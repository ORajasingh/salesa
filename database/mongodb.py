from pymongo import MongoClient
from config import MONGODB_URI

print("MONGODB_URI:", MONGODB_URI)

client = MongoClient(MONGODB_URI)

print("Databases:", client.list_database_names())

db = client.sales_agent

products = db.products
customers = db.customers
orders = db.orders

print("Collection:", products.full_name)
print("Count:", products.count_documents({}))