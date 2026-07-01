def calculate_discount(price, percent):
    discount = price * percent / 100

    return {
        "original_price": price,
        "discount": discount,
        "final_price": price - discount
    }