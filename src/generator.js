// [Fixed] Products now align with Devvit Gold standards (5, 25, 50)
    zip.file("products.json", JSON.stringify({
        "$schema": "https://developers.reddit.com/schema/products.json",
        "products": [
            { "sku": "tip_5_gold", "displayName": "Bronze Tip (5 Gold)", "price": 5, ... },
            { "sku": "tip_25_gold", "displayName": "Silver Tip (25 Gold)", "price": 25, ... },
            // ...
        ]
    }, null, 2));