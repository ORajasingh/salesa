from dotenv import load_dotenv
import os

load_dotenv()

MONGODB_URI = os.getenv("MONGODB_URI")

OLLAMA_URL = os.getenv("OLLAMA_URL")

MODEL = os.getenv("MODEL")