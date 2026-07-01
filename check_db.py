from pymongo import MongoClient

client = MongoClient("mongodb://localhost:27017")

db = client.sales_agent

products = db.products

for p in products.find():
    print(p)