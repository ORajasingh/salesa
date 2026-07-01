from database.mongodb import orders, products
import uuid
from datetime import datetime


def create_order(customer_email, product_name, quantity):
    print("\n========== CREATE ORDER ==========")
    print("Customer:", customer_email)
    print("Product:", product_name)
    print("Quantity:", quantity)

    # Find product
    product = products.find_one(
        {
            "name": {
                "$regex": f"^{product_name}$",
                "$options": "i"
            }
        }
    )

    if not product:
        return {
            "success": False,
            "message": "Product not found."
        }

    price = product["price"]
    stock = product["stock"]

    print("Current Stock:", stock)
    print("Price:", price)

    # Check stock
    if stock < quantity:
        return {
            "success": False,
            "message": f"Only {stock} item(s) available."
        }

    total = quantity * price

    order = {
        "order_id": str(uuid.uuid4())[:8].upper(),
        "customer_email": customer_email,
        "product_name": product["name"],
        "quantity": quantity,
        "price": price,
        "total": total,
        "status": "Pending",
        "created_at": datetime.utcnow()
    }

    # Save order
    orders.insert_one(order)

    # Update inventory
    result = products.update_one(
        {
            "_id": product["_id"]
        },
        {
            "$inc": {
                "stock": -quantity
            }
        }
    )

    print("Inventory Updated")
    print("Matched:", result.matched_count)
    print("Modified:", result.modified_count)

    print("========== ORDER CREATED ==========\n")

    return {
        "success": True,
        "message": "Order created successfully.",
        "order": {
            "order_id": order["order_id"],
            "customer_email": customer_email,
            "product_name": product["name"],
            "quantity": quantity,
            "price": price,
            "total": total,
            "status": "Pending"
        }
    }


def get_order(order_id):
    order = orders.find_one(
        {
            "order_id": order_id
        },
        {
            "_id": 0
        }
    )

    if not order:
        return {
            "success": False,
            "message": "Order not found."
        }

    return order


def customer_orders(customer_email):
    data = list(
        orders.find(
            {
                "customer_email": customer_email
            },
            {
                "_id": 0
            }
        )
    )

    return data


def cancel_order(order_id):
    order = orders.find_one(
        {
            "order_id": order_id
        }
    )

    if not order:
        return {
            "success": False,
            "message": "Order not found."
        }

    if order["status"] == "Cancelled":
        return {
            "success": False,
            "message": "Order already cancelled."
        }

    # Restore stock
    products.update_one(
        {
            "name": order["product_name"]
        },
        {
            "$inc": {
                "stock": order["quantity"]
            }
        }
    )

    # Update order status
    orders.update_one(
        {
            "order_id": order_id
        },
        {
            "$set": {
                "status": "Cancelled"
            }
        }
    )

    return {
        "success": True,
        "message": "Order cancelled successfully."
    }