import os
import json
import logging
from datetime import date
import google.generativeai as genai

from app.services import basic_parser

# Setup logger
logger = logging.getLogger(__name__)

GEMINI_MODELS = ['gemini-3.5-flash', 'gemini-flash-latest', 'gemini-3.8-flash']

def init_gemini(custom_key: str = None):
    api_key = custom_key or os.environ.get("GEMINI_API_KEY")
    if not api_key:
        logger.warning("GEMINI_API_KEY not found in environment variables or user settings.")
        return False
    genai.configure(api_key=api_key)
    return True

async def call_gemini_vision(image_bytes: bytes, prompt: str, custom_key: str = None) -> dict:
    """
    Takes an image as bytes and a prompt, sends them to Gemini 1.5 Flash,
    and returns the parsed JSON dictionary.
    """
    if not init_gemini(custom_key):
        raise Exception("Gemini API is not configured. Missing GEMINI_API_KEY.")

    # Try modern vision models
    image_parts = [
        {
            "mime_type": "image/jpeg",
            "data": image_bytes
        }
    ]

    for model_name in GEMINI_MODELS:
        try:
            model = genai.GenerativeModel(model_name)
            response = model.generate_content([prompt, image_parts[0]])
            text = response.text
            
            # Strip out markdown formatting if the model returns it (e.g., ```json ... ```)
            if "```json" in text:
                text = text.split("```json")[1].split("```")[0].strip()
            elif "```" in text:
                text = text.split("```")[1].strip()
                
            return json.loads(text)
        except Exception as e:
            logger.warning(f"Vision model {model_name} failed: {e}. Trying next.")
            
    logger.error("All Gemini vision models failed.")
    raise Exception("Failed to extract data from image. Please try again.")

async def process_voice_narration(
    narration: str,
    conversation_history: list = None,
    existing_drafts: list = None,
    categories: list = None,
    payment_methods: list = None,
    currency: str = "₹",
    custom_gemini_key: str = None,
    today: date = None
) -> dict:
    """
    Processes natural spoken voice narration or text chat messages from user.
    Extracts multi-item expense details, maps categories and payment methods,
    analyzes meal/day timeframes (morning, afternoon, evening, night),
    and returns a structured JSON payload with agent response.
    """
    # Clean and normalize categories and payment methods
    clean_cats = []
    for c in (categories or []):
        if isinstance(c, str) and c.strip():
            clean_cats.append(c.strip())
        elif isinstance(c, dict) and c.get("name"):
            clean_cats.append(c["name"].strip())
    categories = clean_cats if clean_cats else ["Food", "Grocery", "Fuel", "Shopping", "Entertainment", "Rent", "Medical", "Electricity", "Travel", "Miscellaneous"]

    clean_pms = []
    for p in (payment_methods or []):
        if isinstance(p, str) and p.strip():
            clean_pms.append(p.strip())
        elif isinstance(p, dict) and p.get("name"):
            clean_pms.append(p["name"].strip())
    payment_methods = clean_pms if clean_pms else ["Cash", "UPI", "Credit Card", "Debit Card", "Bank Transfer", "Wallet"]

    today = today or date.today()
    today_str = today.isoformat()

    # Format previous conversation turns if provided
    formatted_chat = ""
    if conversation_history:
        formatted_chat = "Previous Conversation History (maintain context and memory):\n"
        for msg in conversation_history[-6:]:  # Keep recent context
            if not isinstance(msg, dict):
                continue
            is_user = msg.get("role") == "user" or msg.get("sender") == "user"
            role = "User" if is_user else "Assistant"
            content = msg.get("content") or msg.get("text") or ""
            formatted_chat += f"{role}: {content}\n"

    # Callers decide which key this user may use, so never fall back to the server key here
    api_key = custom_gemini_key
    if api_key:
        import asyncio
        for model_name in GEMINI_MODELS:
            try:
                genai.configure(api_key=api_key)
                model = genai.GenerativeModel(model_name)
                
                prompt = f"""
You are an intelligent, friendly AI Voice Expense Agent for the MyMoney personal finance app.
Today's Date: {today_str}
Default Currency: {currency}

Available Categories: {json.dumps(categories)}
Available Payment Methods: {json.dumps(payment_methods)}

{formatted_chat}
Current Existing Expense Drafts:
{json.dumps(existing_drafts or [])}

Latest User Narration / Message:
"{narration}"

INSTRUCTIONS:
1. Analyze the spoken narration carefully in relation to the conversation history and existing drafts:
   - IF THE USER IS EDITING OR CORRECTING PREVIOUS DRAFTS (e.g. "Change amount to 800", "Actually it was 500", "Make payment method Cash", "Change category to Dinner", "Change store to DMart"):
     Apply those requested modifications directly to the corresponding item in Current Existing Expense Drafts and return the updated draft list.
   - IF THE USER EDITED OR REVISED THE PROMPT TEXT (e.g. changed "1000" to "800" or changed a store name):
     Parse the revised narration and return the accurate updated expense list.
   - IF THE USER IS ADDING NEW EXPENSES (e.g. "Also 50 for chai"):
     Keep the existing drafts and append the new expense item.
   - IF THE USER SAYS TO DELETE/REMOVE AN ITEM (e.g. "Remove the first item" or "Delete biryani"):
     Remove that item from the draft list.
2. TIMING & DURATION ANALYSIS (Extract time and context whenever stated):
   - If user mentions "in the morning" / "morning" / "breakfast" -> set "time": "09:00", description: "Morning breakfast/expense"
   - If user mentions "in the afternoon" / "afternoon" / "lunch" -> set "time": "13:00", description: "Afternoon lunch"
   - If user mentions "in the evening" / "evening" / "snacks" -> set "time": "17:30", description: "Evening snack"
   - If user mentions "at night" / "in the night" / "dinner" -> set "time": "20:30", description: "Night dinner"
   - If user mentions a specific time (e.g. "at 8 PM", "10:30 am") -> convert to 24-hr format (e.g. "20:00", "10:30")
   - If user mentions "yesterday" -> compute yesterday's date (YYYY-MM-DD)
3. Extract all distinct expense items with:
   - "title": Clean concise name of item/service (e.g. "Biryani", "Dosa")
   - "amount": float (e.g. 800.0)
   - "category": mapped to best match from Available Categories
   - "payment_method": mapped to best match from Available Payment Methods
   - "date": YYYY-MM-DD
   - "time": HH:MM or ""
   - "location": store/merchant/platform name or ""
   - "description": brief summary with any timeframe mentioned
4. Generate a friendly, conversational reply_message in natural language explaining what was extracted, updated, or corrected.
5. Return ONLY valid raw JSON with this exact structure:
{{
  "reply_message": "Friendly response string explaining extracted/modified expenses",
  "extracted_expenses": [
    {{
      "title": "Item or Vendor Name",
      "amount": 100.0,
      "category": "Food",
      "payment_method": "UPI",
      "date": "YYYY-MM-DD",
      "time": "",
      "location": "",
      "description": ""
    }}
  ],
  "confidence": 0.95,
  "requires_clarification": false
}}
"""
                response = await asyncio.wait_for(
                    asyncio.to_thread(model.generate_content, prompt),
                    timeout=12.0
                )
                text = response.text.strip()

                if "```json" in text:
                    text = text.split("```json")[1].split("```")[0].strip()
                elif "```" in text:
                    text = text.split("```")[1].strip()

                result = json.loads(text)
                if isinstance(result, dict) and "extracted_expenses" in result:
                    return result
            except asyncio.TimeoutError:
                logger.warning(f"Model {model_name} timed out. Using the basic parser.")
                break
            except Exception as e:
                logger.warning(f"Model {model_name} failed: {e}. Trying next or fallback.")

    return basic_parser.parse(narration, existing_drafts, categories, payment_methods, today)
