from tools.customer_tools import create_customer
from tools.customer_tools import get_customer

print(
    create_customer(
        "Obed Rajasingh",
        "obed@gmail.com",
        "9876543210",
        "OpenAI",
        "Thoothukudi"
    )
)

print(
    get_customer("obed@gmail.com")
)