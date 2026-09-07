from fastapi import FastAPI
from fastapi.responses import HTMLResponse, Response
from fastapi.staticfiles import StaticFiles
from openai import OpenAI
import json
import uvicorn

from config import OLLAMA_URL, MODEL
from database.mongodb import db
from tools.product_tools import search_products, check_inventory
from tools.customer_tools import create_customer, get_customer
from tools.order_tools import (
    create_order,
    get_order,
    customer_orders,
    cancel_order,
)
from tools.pricing_tools import calculate_discount

app = FastAPI(title="Sales Agent")
app.mount("/ui", StaticFiles(directory="ui"), name="ui")

client = OpenAI(base_url=OLLAMA_URL, api_key="ollama")

with open("prompts/sales_prompt.md", encoding="utf-8") as f:
    SYSTEM_PROMPT = f.read()

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "search_products",
            "description": "Search the product catalog for laptops and accessories by name or category",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Search keyword (e.g. Dell, laptop, MacBook)"}
                },
                "required": ["query"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "check_inventory",
            "description": "Check stock availability and price for a specific product",
            "parameters": {
                "type": "object",
                "properties": {
                    "product": {"type": "string", "description": "Exact product name"}
                },
                "required": ["product"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "create_customer",
            "description": "Register a new customer in the CRM",
            "parameters": {
                "type": "object",
                "properties": {
                    "name": {"type": "string", "description": "Customer full name"},
                    "email": {"type": "string", "description": "Customer email address"},
                    "phone": {"type": "string", "description": "Customer phone number"},
                    "company": {"type": "string", "description": "Company name (optional)"},
                    "address": {"type": "string", "description": "Customer address (optional)"}
                },
                "required": ["name", "email", "phone"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_customer",
            "description": "Look up a customer by their email address",
            "parameters": {
                "type": "object",
                "properties": {
                    "email": {"type": "string", "description": "Customer email address"}
                },
                "required": ["email"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "create_order",
            "description": "Place a new order for a customer. Price and inventory are handled automatically.",
            "parameters": {
                "type": "object",
                "properties": {
                    "customer_email": {"type": "string", "description": "Customer's email address"},
                    "product_name": {"type": "string", "description": "Name of the product to order"},
                    "quantity": {"type": "integer", "description": "Number of items to order"}
                },
                "required": ["customer_email", "product_name", "quantity"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "get_order",
            "description": "Get detailed information about an order by its order ID",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {"type": "string", "description": "The order ID (e.g. ABC12345)"}
                },
                "required": ["order_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "customer_orders",
            "description": "Retrieve all orders placed by a customer",
            "parameters": {
                "type": "object",
                "properties": {
                    "customer_email": {"type": "string", "description": "Customer's email address"}
                },
                "required": ["customer_email"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "cancel_order",
            "description": "Cancel an existing order. Inventory is automatically restored.",
            "parameters": {
                "type": "object",
                "properties": {
                    "order_id": {"type": "string", "description": "The order ID to cancel"}
                },
                "required": ["order_id"]
            }
        }
    },
    {
        "type": "function",
        "function": {
            "name": "calculate_discount",
            "description": "Calculate the discounted price after applying a percentage off",
            "parameters": {
                "type": "object",
                "properties": {
                    "price": {"type": "number", "description": "Original price"},
                    "percent": {"type": "number", "description": "Discount percentage (0-100)"}
                },
                "required": ["price", "percent"]
            }
        }
    }
]

TOOL_MAP = {
    "search_products": lambda a: search_products(a["query"]),
    "check_inventory": lambda a: check_inventory(a["product"]),
    "create_customer": lambda a: create_customer(a.get("name",""), a.get("email",""), a.get("phone",""), a.get("company",""), a.get("address","")),
    "get_customer": lambda a: get_customer(a["email"]),
    "create_order": lambda a: create_order(a["customer_email"], a["product_name"], a["quantity"]),
    "get_order": lambda a: get_order(a["order_id"]),
    "customer_orders": lambda a: customer_orders(a["customer_email"]),
    "cancel_order": lambda a: cancel_order(a["order_id"]),
    "calculate_discount": lambda a: calculate_discount(a["price"], a["percent"]),
}


@app.get("/favicon.ico")
async def favicon():
    return Response(status_code=204)


@app.get("/", response_class=HTMLResponse)
async def root():
    with open("ui/index.html", encoding="utf-8") as f:
        return f.read()


@app.get("/api/products")
async def list_products():
    items = []
    for p in db.products.find({}, {"_id": 0}):
        items.append(p)
    return items


CONFIRM_TOOLS = {"create_customer", "create_order", "cancel_order"}

@app.post("/api/search")
async def api_search(data: dict):
    return search_products(data.get("query", ""))

@app.post("/api/inventory")
async def api_inventory(data: dict):
    return check_inventory(data.get("product", ""))

@app.post("/api/customer")
async def api_customer(data: dict):
    return get_customer(data.get("email", ""))

@app.post("/api/customer-orders")
async def api_customer_orders(data: dict):
    return customer_orders(data.get("email", ""))

@app.post("/api/create-customer")
async def api_create_customer(data: dict):
    return create_customer(data.get("name",""), data.get("email",""), data.get("phone",""), data.get("company",""), data.get("address",""))

@app.post("/api/create-order")
async def api_create_order(data: dict):
    return create_order(data.get("customer_email",""), data.get("product_name",""), data.get("quantity", 1))

@app.post("/api/cancel-order")
async def api_cancel_order(data: dict):
    return cancel_order(data.get("order_id", ""))

@app.post("/api/chat")
async def chat(data: dict):
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    for msg in data.get("history", []):
        messages.append(msg)
    messages.append({"role": "user", "content": data["message"]})

    for _ in range(10):
        response = client.chat.completions.create(
            model=MODEL,
            messages=messages,
            tools=TOOLS,
            temperature=0.7,
        )

        choice = response.choices[0]
        msg = choice.message

        if msg.tool_calls:
            critical = [tc for tc in msg.tool_calls if tc.function.name in CONFIRM_TOOLS]
            if critical:
                pending = []
                for tc in critical:
                    args = json.loads(tc.function.arguments)
                    pending.append({"tool": tc.function.name, "arguments": args})
                return {
                    "role": "assistant",
                    "content": msg.content or "",
                    "requires_approval": True,
                    "pending_actions": pending
                }

            messages.append({
                "role": "assistant",
                "content": msg.content or "",
                "tool_calls": [
                    {
                        "id": tc.id,
                        "type": "function",
                        "function": {
                            "name": tc.function.name,
                            "arguments": tc.function.arguments
                        }
                    }
                    for tc in msg.tool_calls
                ]
            })
            for tc in msg.tool_calls:
                name = tc.function.name
                args = json.loads(tc.function.arguments)
                try:
                    result = TOOL_MAP[name](args)
                except Exception as e:
                    result = {"error": str(e)}
                messages.append({
                    "role": "tool",
                    "tool_call_id": tc.id,
                    "content": json.dumps(result)
                })
        else:
            return {"role": "assistant", "content": msg.content or ""}

    return {"role": "assistant", "content": "I'm sorry, I couldn't complete that request."}

@app.post("/api/execute")
async def execute_action(data: dict):
    action = data.get("action", {})
    tool = action.get("tool", "")
    args = action.get("arguments", {})
    if tool not in TOOL_MAP:
        return {"success": False, "message": "Unknown tool"}
    try:
        result = TOOL_MAP[tool](args)
        return {"success": True, "tool": tool, "result": result}
    except Exception as e:
        return {"success": False, "message": str(e)}


if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=8000)
