from database.mongodb import products

result = products.update_one(
    {"name": "Dell Inspiron 15"},
    {"$inc": {"stock": -1}}
)

print(result.matched_count)
print(result.modified_count)

print(products.find_one({"name": "Dell Inspiron 15"}))