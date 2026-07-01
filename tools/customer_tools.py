from database.mongodb import customers
from datetime import datetime
import random


def create_customer(name: str,
                    email: str,
                    phone: str,
                    company: str = "",
                    address: str = ""):

    # Check if customer already exists
    existing = customers.find_one({"email": email})

    if existing:
        return {
            "success": False,
            "message": "Customer already exists.",
            "customer": {
                "name": existing["name"],
                "email": existing["email"],
                "phone": existing["phone"]
            }
        }

    customer = {
        "customer_id": f"CUS{random.randint(1000,9999)}",
        "name": name,
        "email": email,
        "phone": phone,
        "company": company,
        "address": address,
        "created_at": datetime.utcnow()
    }

    customers.insert_one(customer)

    customer.pop("_id", None)

    return {
        "success": True,
        "message": "Customer created successfully.",
        "customer": customer
    }


def get_customer(email: str):

    customer = customers.find_one(
        {"email": email},
        {"_id": 0}
    )

    if customer:
        return customer

    return {
        "success": False,
        "message": "Customer not found."
    }