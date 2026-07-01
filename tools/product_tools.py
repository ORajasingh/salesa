import re
from database.mongodb import products

print("Collection:", products.full_name)

print("Documents:")
for p in products.find():
    print(p)


def search_products(query: str):
    print("Searching:", query)

    # Split the query into words
    words = re.findall(r"\w+", query)

    # Create OR regex: Dell|laptop
    regex = "|".join(words)

    items = list(
        products.find(
            {
                "$or": [
                    {
                        "name": {
                            "$regex": regex,
                            "$options": "i"
                        }
                    },
                    {
                        "category": {
                            "$regex": regex,
                            "$options": "i"
                        }
                    }
                ]
            },
            {
                "_id": 0
            }
        )
    )

    print(items)

    return items


def check_inventory(product: str):
    print("Checking:", product)

    item = products.find_one(
        {
            "name": {
                "$regex": f"^{re.escape(product)}$",
                "$options": "i"
            }
        },
        {
            "_id": 0
        }
    )

    print(item)

    if not item:
        return {
            "available": False,
            "stock": 0
        }

    return {
        "available": item["stock"] > 0,
        "stock": item["stock"],
        "price": item["price"]
    }
