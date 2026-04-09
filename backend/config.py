from dotenv import load_dotenv
import os

load_dotenv()

MONGO_URI = os.getenv("MONGO_URI")
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY")
GROQ_API_KEY=os.getenv("GROQ_API_KEY")
FACT_CHECK_KEY=os.getenv("FACT_CHECK_KEY")