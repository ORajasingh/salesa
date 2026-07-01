from database.mongodb import customers

def create_customer(name, email, phone):
    customer = {
        "name": name,
        "email": email,
        "phone": phone
    }

    customers.insert_one(customer)

    return {
        "message": "Customer created successfully",
        "customer": customer
    }


def get_customer(email):
    customer = customers.find_one(
        {"email": email},
        {"_id": 0}
    )

    if customer:
        return customer

    return {
        "message": "Customer not found"
    }