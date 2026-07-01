from mcp.server.fastmcp import FastMCP

from tools.product_tools import search_products, check_inventory
from tools.customer_tools import create_customer, get_customer
from tools.order_tools import (
    create_order,
    get_order,
    customer_orders,
    cancel_order,
)

mcp = FastMCP("Sales Agent")


@mcp.tool()
def search_product(query: str):
    """
    Search the company's internal MongoDB product catalog.

    Always use this tool when the user asks about:
    - Dell laptops
    - HP laptops
    - MacBooks
    - Products
    - Prices
    - Product recommendations
    - Search products
    - Find laptops

    Do NOT use the browser or web search for product catalog questions.
    """
    return search_products(query)


@mcp.tool()
def inventory(product: str):
    """Check inventory."""
    return check_inventory(product)


@mcp.tool()
def add_customer(
    name: str,
    email: str,
    phone: str,
    company: str = "",
    address: str = ""
):
    """Create a new customer in the CRM."""
    return create_customer(
        name,
        email,
        phone,
        company,
        address
    )


@mcp.tool()
def customer(email: str):
    """Get customer details using email."""
    return get_customer(email)


@mcp.tool()
def order(
    customer_email: str,
    product_name: str,
    quantity: int
):
    """
    Create a new order.

    The price is automatically read from MongoDB.
    Inventory is automatically reduced.
    """
    return create_order(
        customer_email,
        product_name,
        quantity
    )


@mcp.tool()
def get_order_details(order_id: str):
    """Get order details by Order ID."""
    return get_order(order_id)


@mcp.tool()
def customer_order_history(customer_email: str):
    """Get all orders placed by a customer."""
    return customer_orders(customer_email)


@mcp.tool()
def cancel_customer_order(order_id: str):
    """
    Cancel an order.

    Inventory is automatically restored.
    """
    return cancel_order(order_id)


if __name__ == "__main__":
    mcp.run(transport="stdio")