import json

from pymongo import MongoClient

client = MongoClient("mongodb://localhost:27017")

db = client.sales_agent

products = db.products

products.delete_many({})

with open("data/products.json") as f:
    data = json.load(f)

products.insert_many(data)

print("Products Imported")