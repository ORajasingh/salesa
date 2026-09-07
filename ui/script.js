let chatHistory = [];
let allProducts = [];

document.addEventListener("DOMContentLoaded", async () => {
    loadProducts();
    setupChatInput();
    setupBrandFilters();
});

function setupChatInput() {
    const input = document.getElementById("chat-input");
    input.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { e.preventDefault(); sendMessage(); }
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") { closeChat(); closeModal(); }
    });
}

function setupBrandFilters() {
    const brands = ["Dell", "HP", "Apple", "ASUS", "Lenovo", "Acer"];
    const container = document.getElementById("brand-list");
    brands.forEach(b => {
        const btn = document.createElement("button");
        btn.className = "brand-chip";
        btn.textContent = b;
        btn.onclick = () => {
            document.querySelectorAll(".brand-chip").forEach(c => c.classList.remove("active"));
            btn.classList.add("active");
            filterByBrand(b);
        };
        container.appendChild(btn);
    });
}

async function loadProducts() {
    try {
        const res = await fetch("/api/products");
        allProducts = await res.json();
        renderProducts(allProducts);
    } catch (e) {
        document.getElementById("product-grid").innerHTML =
            `<div class="loading">Failed to load products</div>`;
    }
}

function renderProducts(products) {
    const grid = document.getElementById("product-grid");
    if (!products.length) {
        grid.innerHTML = `<div class="loading">No products found</div>`;
        document.getElementById("products-count").textContent = "";
        return;
    }
    document.getElementById("products-count").textContent = `${products.length} results`;
    grid.innerHTML = products.map(p => {
        const stock = p.stock || 0;
        let badgeClass = "in-stock";
        let badgeText = "In Stock";
        if (stock === 0) { badgeClass = "out-of-stock"; badgeText = "Out of Stock"; }
        else if (stock <= 3) { badgeClass = "low-stock"; badgeText = `Only ${stock} left`; }
        const brand = p.brand || p.category || "";
        const model = p.model || "";
        const price = p.price || 0;
        const name = p.name || "";
        const safeName = name.replace(/'/g, "\\'");
        const imgIcons = { "Dell": "💻", "HP": "💻", "Apple": "🍎", "ASUS": "💻", "Lenovo": "💻", "Acer": "💻" };
        const icon = imgIcons[brand] || "💻";
        return `
            <div class="product-card">
                <div class="product-image">
                    <span>${icon}</span>
                    <span class="stock-badge ${badgeClass}">${badgeText}</span>
                </div>
                <div class="product-body">
                    <div class="product-brand">${brand}</div>
                    <div class="product-name">${name}</div>
                    ${model ? `<div class="product-model">${model}</div>` : ""}
                    <div class="product-price"><span class="currency">&#8377;</span>${price.toLocaleString("en-IN")}</div>
                    <div class="product-meta">
                        <span>Stock: ${stock}</span>
                    </div>
                    <div class="product-actions">
                        <button class="btn btn-ai" onclick="quickInfo('${safeName}')">Quick Info</button>
                        <button class="btn btn-order" onclick="quickOrder('${safeName}')">Buy Now</button>
                    </div>
                </div>
            </div>
        `;
    }).join("");
}

function filterByBrand(brand) {
    const filtered = allProducts.filter(p => (p.brand || "").toLowerCase() === brand.toLowerCase());
    document.getElementById("products-title").textContent = `${brand} Laptops`;
    renderProducts(filtered);
}

async function searchProducts() {
    const query = document.getElementById("search-input").value.trim();
    if (!query) { loadProducts(); return; }
    const q = query.toLowerCase();
    const filtered = allProducts.filter(p =>
        (p.name || "").toLowerCase().includes(q) ||
        (p.brand || "").toLowerCase().includes(q) ||
        (p.model || "").toLowerCase().includes(q) ||
        (p.category || "").toLowerCase().includes(q)
    );
    document.getElementById("products-title").textContent = `Search: "${query}"`;
    document.querySelectorAll(".brand-chip").forEach(c => c.classList.remove("active"));
    renderProducts(filtered);
}

async function quickInfo(name) {
    openChat();
    const data = await apiPost("/api/inventory", { product: name });
    const p = allProducts.find(x => x.name === name);
    let html = `<p><strong>${name}</strong></p>`;
    if (data && data.stock !== undefined) {
        const emoji = data.available ? "&#9989;" : "&#10060;";
        html += `<p>${emoji} Stock: ${data.stock} | Price: &#8377;${(data.price || 0).toLocaleString("en-IN")}</p>`;
        if (p && p.model) html += `<p>Model: ${p.model}</p>`;
    } else {
        html += `<p>${data && data.message || "No info available"}</p>`;
    }
    addMessage("assistant", html);
}

async function quickOrder(name) {
    openChat();
    const email = prompt("Enter your email to place the order:");
    if (!email) return;
    addMessage("user", `<p>I want to order <strong>${name}</strong></p>`);
    const prod = allProducts.find(x => x.name === name);
    const price = prod ? prod.price : 0;
    const approveId = "approve-" + Date.now();
    const action = JSON.stringify({ tool: "create_order", arguments: { customer_email: email, product_name: name, quantity: 1 } });
    const html = `<div id="${approveId}">
        <p><strong>Order Summary:</strong></p>
        <p>Product: ${name}</p>
        <p>Price: &#8377;${price.toLocaleString("en-IN")}</p>
        <p>Quantity: 1</p>
        <p>Total: &#8377;${price.toLocaleString("en-IN")}</p>
        <p>Email: ${email}</p>
        <div class="approve-actions">
            <button class="btn-approve" onclick="approveOrder('${approveId}', '${encodeURIComponent(action)}')">&#9989; Place Order</button>
            <button class="btn-deny" onclick="denyAction('${approveId}')">&#10060; Cancel</button>
        </div>
    </div>`;
    addMessage("assistant", html);
}

async function approveOrder(approveId, actionJson) {
    document.getElementById(approveId).querySelector(".approve-actions").innerHTML = "<p style='color:#059669'>&#8987; Processing...</p>";
    const action = JSON.parse(decodeURIComponent(actionJson));
    const res = await fetch("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
    });
    const data = await res.json();
    const container = document.getElementById(approveId);
    if (data.success && data.result) {
        const r = data.result;
        const oid = r.order?.order_id || "";
        const total = r.order?.total || 0;
        container.querySelector(".approve-actions").innerHTML =
            `<p style="color:#059669">&#9989; Order <strong>${oid}</strong> placed! Total: &#8377;${total.toLocaleString("en-IN")}</p>`;
        chatHistory.push({ role: "user", content: `I want to order ${container.querySelector("p strong")?.textContent || ""}` });
        chatHistory.push({ role: "assistant", content: `Order placed! ID: ${oid}` });
    } else {
        container.querySelector(".approve-actions").innerHTML =
            `<p style="color:#dc2626">&#10060; ${data.message || "Order failed"}</p>`;
    }
}

async function sendQuick(text) {
    if (!text) return;
    openChat();
    addMessage("user", `<p>${text}</p>`);

    const tl = text.toLowerCase();

    if (tl.startsWith("look up customer") || tl.startsWith("find customer")) {
        const email = tl.replace(/.*(look up customer|find customer)\s*/i, "").trim();
        const data = await apiPost("/api/customer", { email });
        showResult(data, "customer");
        return;
    }
    if (tl.startsWith("show orders") || tl.startsWith("orders for")) {
        const email = tl.replace(/.*(show orders for|orders for)\s*/i, "").trim();
        const data = await apiPost("/api/customer-orders", { email });
        showResult(data, "orders");
        return;
    }
    if (tl.startsWith("in stock") || tl.startsWith("available")) {
        const available = allProducts.filter(p => p.stock > 0);
        showProductList(available, "In Stock");
        return;
    }
    if (tl.includes("under") || tl.includes("below") || tl.includes("less than")) {
        const nums = tl.match(/\d+/g);
        if (nums) {
            const max = parseInt(nums[0]);
            const filtered = allProducts.filter(p => p.price <= max);
            showProductList(filtered, `Under &#8377;${max.toLocaleString("en-IN")}`);
            return;
        }
    }
    if (tl.startsWith("show all") || tl.startsWith("all products")) {
        renderProducts(allProducts);
        document.getElementById("products-title").textContent = "All Laptops";
        addMessage("assistant", `<p>Showing all ${allProducts.length} products above.</p>`);
        return;
    }

    sendToLLM(text);
}

function showResult(data, type) {
    if (!data || data.success === false) {
        addMessage("assistant", `<p style="color:#dc2626">${data && data.message || "Not found"}</p>`);
        return;
    }
    if (type === "customer") {
        addMessage("assistant", `<p>&#128100; <strong>${data.name}</strong><br>Email: ${data.email}<br>Phone: ${data.phone}${data.company ? "<br>Company: "+data.company : ""}${data.address ? "<br>Address: "+data.address : ""}</p>`);
    } else if (type === "orders") {
        if (Array.isArray(data) && data.length) {
            let html = `<p><strong>Orders (${data.length}):</strong></p>`;
            data.forEach(o => {
                html += `<p>&#128230; <strong>${o.order_id}</strong> — ${o.product_name} x${o.quantity} — &#8377;${(o.total||0).toLocaleString("en-IN")} — ${o.status}</p>`;
            });
            addMessage("assistant", html);
        } else {
            addMessage("assistant", `<p>No orders found.</p>`);
        }
    }
}

function showProductList(products, title) {
    renderProducts(products);
    document.getElementById("products-title").textContent = title;
    addMessage("assistant", `<p>Showing ${products.length} products. Scroll up to see them.</p>`);
}

async function sendToLLM(text) {
    const typingId = "typing-" + Date.now();
    const container = document.getElementById("chat-messages");
    const typingDiv = document.createElement("div");
    typingDiv.className = "msg assistant";
    typingDiv.id = typingId;
    typingDiv.innerHTML = `<div class="msg-avatar">A</div><div class="msg-bubble"><div class="typing-indicator"><span></span><span></span><span></span></div></div>`;
    container.appendChild(typingDiv);
    container.scrollTop = container.scrollHeight;

    try {
        const res = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: text, history: chatHistory }),
        });
        const data = await res.json();
        document.getElementById(typingId).remove();

        if (data.requires_approval) {
            let content = (data.content || "").replace(/\n/g, "<br>");
            const approveId = "approve-" + Date.now();
            const actions = data.pending_actions || [];
            let actionSummary = "";
            actions.forEach(a => {
                if (a.tool === "create_customer") {
                    actionSummary += `<p>&#128100; <strong>New Customer:</strong> ${a.arguments.name || ""} (${a.arguments.email || ""})</p>`;
                } else if (a.tool === "create_order") {
                    actionSummary += `<p>&#128230; <strong>New Order:</strong> ${a.arguments.product_name || ""} x${a.arguments.quantity || 1}</p>`;
                } else if (a.tool === "cancel_order") {
                    actionSummary += `<p>&#10060; <strong>Cancel Order:</strong> ${a.arguments.order_id || ""}</p>`;
                }
            });
            const html = `<div id="${approveId}">${content}${actionSummary}<div class="approve-actions"><button class="btn-approve" onclick="approveAction('${approveId}', '${encodeURIComponent(JSON.stringify(actions[0]))}')">&#9989; Approve</button><button class="btn-deny" onclick="denyAction('${approveId}')">&#10060; Deny</button></div></div>`;
            addMessage("assistant", html);
            return;
        }

        let content = data.content || "";
        content = content.replace(/\n/g, "<br>");
        addMessage("assistant", `<p>${content}</p>`);
        chatHistory.push({ role: "user", content: text });
        chatHistory.push({ role: data.role, content: data.content });
    } catch (err) {
        document.getElementById(typingId).remove();
        addMessage("assistant", `<p style="color:#dc2626">Error: could not reach the server.</p>`);
    }
}

async function approveAction(approveId, actionJson) {
    document.getElementById(approveId).querySelector(".approve-actions").innerHTML = "<p style='color:#059669'>&#8987; Processing...</p>";
    const action = JSON.parse(decodeURIComponent(actionJson));
    const res = await fetch("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
    });
    const data = await res.json();
    const container = document.getElementById(approveId);
    let msg = "";
    if (data.success) {
        const r = data.result || {};
        if (action.tool === "create_customer") {
            msg = `<p style="color:#059669">&#9989; Customer <strong>${r.customer?.name || ""}</strong> created successfully!</p>`;
        } else if (action.tool === "create_order") {
            msg = `<p style="color:#059669">&#9989; Order <strong>${r.order?.order_id || ""}</strong> placed! Total: &#8377;${(r.order?.total || 0).toLocaleString("en-IN")}</p>`;
        } else if (action.tool === "cancel_order") {
            msg = `<p style="color:#059669">&#9989; Order cancelled successfully.</p>`;
        }
    } else {
        msg = `<p style="color:#dc2626">&#10060; ${data.message || "Action failed"}</p>`;
    }
    container.querySelector(".approve-actions").innerHTML = msg;
}

function denyAction(approveId) {
    const container = document.getElementById(approveId);
    container.querySelector(".approve-actions").innerHTML = "<p style='color:#6b7280'>&#10060; Action cancelled.</p>";
    chatHistory.push({ role: "user", content: "No, do not proceed." });
    chatHistory.push({ role: "assistant", content: "Action cancelled." });
}

async function sendMessage() {
    const input = document.getElementById("chat-input");
    const text = input.value.trim();
    if (!text) return;
    input.value = "";

    const tl = text.toLowerCase();
    addMessage("user", `<p>${text}</p>`);

    if (tl.startsWith("show me ") || tl.startsWith("find ") || tl.startsWith("search ") || tl.startsWith("list ")) {
        const query = text.replace(/^(show me|find|search|list)\s+/i, "").trim();
        const q = query.toLowerCase();
        const filtered = allProducts.filter(p =>
            (p.name || "").toLowerCase().includes(q) ||
            (p.brand || "").toLowerCase().includes(q) ||
            (p.model || "").toLowerCase().includes(q)
        );
        if (filtered.length) {
            showProductList(filtered, `Search: "${query}"`);
            return;
        }
    }

    if (tl.startsWith("stock ") || tl.startsWith("inventory ") || tl.startsWith("check ")) {
        const product = text.replace(/^(stock|inventory|check)\s+/i, "").trim();
        const data = await apiPost("/api/inventory", { product });
        if (data && data.stock !== undefined) {
            addMessage("assistant", `<p>&#9989; <strong>${product}</strong>: ${data.stock} in stock at &#8377;${(data.price||0).toLocaleString("en-IN")}</p>`);
        } else {
            addMessage("assistant", `<p style="color:#dc2626">Product not found.</p>`);
        }
        return;
    }

    sendToLLM(text);
}

async function apiPost(url, body) {
    try {
        const res = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
        });
        return await res.json();
    } catch { return null; }
}

function addMessage(role, content) {
    const container = document.getElementById("chat-messages");
    const div = document.createElement("div");
    div.className = `msg ${role}`;
    div.innerHTML = `<div class="msg-avatar">${role === "user" ? "U" : "A"}</div><div class="msg-bubble">${content}</div>`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function toggleChat() {
    const panel = document.getElementById("chat-panel");
    const overlay = document.getElementById("chat-overlay");
    const fab = document.getElementById("chat-fab");
    const isOpen = panel.classList.contains("open");
    panel.classList.toggle("open");
    overlay.classList.toggle("open");
    fab.style.display = isOpen ? "flex" : "none";
    if (!isOpen) setTimeout(() => document.getElementById("chat-input").focus(), 300);
}

function openChat() {
    const panel = document.getElementById("chat-panel");
    const overlay = document.getElementById("chat-overlay");
    const fab = document.getElementById("chat-fab");
    if (!panel.classList.contains("open")) {
        panel.classList.add("open");
        overlay.classList.add("open");
        fab.style.display = "none";
        setTimeout(() => document.getElementById("chat-input").focus(), 300);
    }
}

function closeChat() {
    document.getElementById("chat-panel").classList.remove("open");
    document.getElementById("chat-overlay").classList.remove("open");
    document.getElementById("chat-fab").style.display = "flex";
}

function showCustomerPanel() {
    document.getElementById("modal-overlay").classList.add("open");
    document.getElementById("customer-modal").classList.add("open");
}

function closeModal() {
    document.getElementById("modal-overlay").classList.remove("open");
    document.getElementById("customer-modal").classList.remove("open");
}

function switchTab(name) {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
    document.querySelector(`.tab[data-tab="${name}"]`).classList.add("active");
    document.getElementById(`tab-${name}`).classList.add("active");
}

async function createCustomerFromModal() {
    const payload = {
        name: document.getElementById("new-name").value.trim(),
        email: document.getElementById("new-email").value.trim(),
        phone: document.getElementById("new-phone").value.trim(),
        company: document.getElementById("new-company").value.trim(),
        address: document.getElementById("new-address").value.trim(),
    };
    if (!payload.name || !payload.email || !payload.phone) return;
    closeModal();
    openChat();
    const approveId = "approve-" + Date.now();
    const action = JSON.stringify({ tool: "create_customer", arguments: payload });
    addMessage("assistant", `<div id="${approveId}">
        <p><strong>New Customer Details:</strong></p>
        <p>Name: ${payload.name}<br>Email: ${payload.email}<br>Phone: ${payload.phone}${payload.company ? "<br>Company: "+payload.company : ""}${payload.address ? "<br>Address: "+payload.address : ""}</p>
        <div class="approve-actions">
            <button class="btn-approve" onclick="approveCustomer('${approveId}', '${encodeURIComponent(action)}')">&#9989; Create Customer</button>
            <button class="btn-deny" onclick="denyAction('${approveId}')">&#10060; Cancel</button>
        </div>
    </div>`);
}

async function approveCustomer(approveId, actionJson) {
    document.getElementById(approveId).querySelector(".approve-actions").innerHTML = "<p style='color:#059669'>&#8987; Processing...</p>";
    const action = JSON.parse(decodeURIComponent(actionJson));
    const res = await fetch("/api/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
    });
    const data = await res.json();
    const container = document.getElementById(approveId);
    if (data.success) {
        container.querySelector(".approve-actions").innerHTML =
            `<p style="color:#059669">&#9989; Customer <strong>${action.arguments.name}</strong> created!</p>`;
    } else {
        container.querySelector(".approve-actions").innerHTML =
            `<p style="color:#dc2626">&#10060; ${data.message || "Failed"}</p>`;
    }
}
