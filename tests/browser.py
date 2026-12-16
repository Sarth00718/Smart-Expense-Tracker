from playwright.sync_api import sync_playwright
from time import monotonic
import os, datetime, re

stage = "Dashboard"
api = "http://localhost:5000/api/"
url = "http://localhost:3000/dashboard"
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.environ.get("TEST_BROWSER"),
        args=["--no-sandbox", "--disable-dev-shm-usage"],
    )
    c = b.new_context(
        viewport={"width": 1440, "height": 1024},
        timezone_id="Asia/Kolkata",
        service_workers="block",
    )
    r = c.request
    a = r.post(
        api + "auth/register",
        data=dict(
            fullName="Aarav Shah", email="aarav@example.test", password="SampleOnly!99"
        ),
    )
    print("login", a.status)
    u = a.json()["data"]

    def post(path, **kw):
        resp = r.post(
            api + path, headers={"Authorization": "Bearer " + u["token"]}, data=kw
        )
        assert resp.ok, (path, resp.status)

    today = datetime.datetime.now(
        datetime.timezone(datetime.timedelta(hours=5.5))
    ).date()
    day = lambda n: today.replace(day=min(n, today.day)).isoformat()
    post("income", date=day(1), source="Salary", amount=64500)
    post("income", date=day(11), source="Freelance", amount=9500)
    for n, (k, d, x) in enumerate(
        [
            ("Bills", "Apartment rent", 15200),
            ("Food", "Weekly groceries", 2140),
            ("Transport", "Metro pass", 850),
            ("Travel", "Train tickets", 1750),
            ("Shopping", "Home supplies", 1420),
            ("Food", "Lunch with friends", 875),
            ("Bills", "Electricity", 1530),
            ("Healthcare", "Pharmacy", 740),
            ("Food", "Fresh produce", 485),
            ("Shopping", "Running shoes", 2390),
            ("Entertainment", "Movie tickets", 690),
            ("Transport", "Cab to office", 265),
            ("Food", "Blue Tokai Coffee", 320),
        ]
    ):
        post(
            "expenses",
            category=k,
            date=day(n + 2),
            description=d,
            amount=x,
            paymentMode="UPI",
        )
    for k, x in [("Food", 4500), ("Transport", 2400), ("Shopping", 5000)]:
        post("budgets", category=k, monthlyBudget=x)
    post("goals", name="Emergency fund", targetAmount=100000, currentAmount=62000)
    if a.status != 201:
        raise ValueError("Register failed")
    c.add_init_script(
        """(u=>{if(sessionStorage.seeded)return;sessionStorage.seeded="yes";localStorage.token=u.token; localStorage.user=JSON.stringify(u.user);localStorage.authMethod='backend'})(%s)"""
        % __import__("json").dumps(u)
    )
    page = c.new_page()
    page.route(
        "**/*",
        lambda route: (
            route.continue_()
            if route.request.url.startswith(("http://localhost:", "http://127.0.0.1:"))
            else route.abort()
        ),
    )
    errors = []
    reqs = []
    console = []
    page.on(
        "console",
        lambda m: (
            console.append(m.type + ": " + m.text[:95])
            if m.type in ("error", "warning")
            else None
        ),
    )
    page.on("pageerror", lambda e: errors.append(str(e)[:100]))
    page.on(
        "request",
        lambda q: reqs.append(q.url.split("/api/")[-1]) if "/api/" in q.url else None,
    )
    t = monotonic()
    page.goto(url, wait_until="domcontentloaded")
    page.locator("body").filter(has_text=__import__("re").compile("74,?000")).wait_for(
        timeout=4500
    )

    print("timing", round(monotonic() - t, 3))
    page.wait_for_timeout(1800)
    print("Dashboard API requests", len(reqs))
    page.screenshot(path=stage + ".png")
    page.set_default_timeout(7500)

    def click(name):
        page.get_by_role("button", name=name, exact=True).first.click()

    def wait(text):
        page.get_by_text(text, exact=False).first.wait_for()

    def save():
        page.locator("[role=dialog] .primary").click()
        page.locator("[role=dialog]").wait_for(state="hidden")

    def amount(n):
        page.locator("input[name=amount]").fill(str(n))

    def go(path):
        page.goto(url + path, wait_until="domcontentloaded")
        page.locator("main").wait_for()
        page.wait_for_timeout(260)

    def fit(w):
        page.set_viewport_size(dict(width=w, height=844 if w < 800 else 1040))
        page.wait_for_timeout(110)
        overflow = page.evaluate(
            "document.documentElement.scrollWidth-window.innerWidth"
        )
        if overflow > 1:
            print("OVERFLOW", page.url, w, overflow)
        assert overflow <= 1

    for w in (390, 360, 768, 1024, 1440):
        fit(w)
        if w == 390:
            page.screenshot(path="Mobile.png", full_page=False)
    click("Toggle theme")
    page.wait_for_timeout(280)
    page.screenshot(path="Dark.png", full_page=False)
    click("Toggle theme")
    print("PASS overview 5 widths + theme")
    for path in [
        "expenses",
        "income",
        "analytics",
        "budgets",
        "goals",
        "schedules",
        "receipt",
        "settings",
        "achievements",
        "ai",
        "heatmap",
    ]:
        go("/" + path)
        assert not page.locator("[role=alert]").count(), path
        for w in (360, 390, 768, 1024, 1440):
            fit(w)
        assert not page.get_by_text("This section failed", exact=False).count()
        print("PASS layout", path)
    go("")
    click("Add income")
    amount("1010.01")
    page.get_by_label("Description").fill("Project payout")
    awaiting = page.locator("[role=dialog] .primary")
    awaiting.focus()
    page.keyboard.press("Enter")
    wait("75,010.01")
    go("/income")
    wait("Project payout")
    click("Add income")
    amount("123")
    page.get_by_label("Description").fill("Test gift")
    save()
    wait("Test gift")
    click("Edit")
    amount("124")
    save()
    wait("124.00")
    click("Delete")
    click("Confirm delete")
    page.get_by_text("Test gift", exact=True).wait_for(state="hidden")
    click("Add income")
    page.keyboard.press("Escape")
    assert not page.locator("[role=dialog]").count()
    print("PASS income create via 2 paths, edit, delete, escape")
    go("/expenses")
    click("Add expense")
    click("Voice entry")
    page.get_by_placeholder("Spent 250 on lunch").fill("Spent 350 on lunch")
    click("Review text")
    wait("Draft only")
    assert page.locator("[name=amount]").input_value() == "350"
    save()
    wait("350.00")
    page.get_by_label("Search transactions").fill("lunch")
    click("Search")
    wait("2 results")
    click("Reset")
    print("PASS voice draft and search")
    go("/analytics")
    wait("Average daily spend")
    for fmt in ["CSV", "JSON", "XLSX", "PDF"]:
        click("Export")
        with page.expect_download() as dl:
            click(fmt)
        f = dl.value
        assert f.path().stat().st_size > 120
        f.save_as("sample." + fmt.lower())
    print("PASS four file downloads")
    go("/budgets")
    click("Add budget")
    amount("2500")
    save()
    wait("over budget")
    go("/goals")
    click("Add contribution")
    amount(500)
    save()
    wait("62,500.00")
    go("/schedules")
    click("Add schedule")
    amount(500)
    page.get_by_label("First due date").fill(today.isoformat())
    click("Preview dates")
    wait("Next dates")
    click("Activate schedule")
    click("Pause")
    click("Resume")
    print("PASS plans")
    go("/settings")
    page.get_by_label("New category").fill("Books & stationery")
    page.get_by_role("button", name="Add", exact=True).first.click()
    wait("Books & stationery")
    go("/ai")
    page.get_by_placeholder("Where did I spend the most?").fill("My expenses?")
    click("Send")
    wait("Local calculation")
    print("PASS settings and fallback")
    go("")
    click("Add expense")
    amount("11.11")
    page.get_by_label("Description").fill("Queued notebook")
    c.set_offline(True)
    page.wait_for_timeout(200)
    save()
    wait("1 queued")
    assert not page.evaluate(
        "Object.keys(localStorage).filter(k=>k.startsWith('tracker.pending.')).some(k=>localStorage[k].includes('Authorization')||localStorage[k].includes(localStorage.token))"
    )
    c.set_offline(False)
    wait("Changes synced")
    page.reload()
    wait("Queued notebook")
    assert page.get_by_text("Queued notebook").count() == 1
    print("PASS offline replay")
    assert not errors, errors
    click("Sign out")
    wait("Welcome back")
    page.get_by_text("Create a new account").click()
    page.get_by_label("Full name").fill("Priya Test")
    page.get_by_label("Email address").fill("priya@example.test")
    page.get_by_label("Password").fill("Tests!23456")
    click("Create account")
    wait("Add your first transaction")
    assert not page.get_by_text("Queued notebook").count()
    click("Sign out")
    wait("Welcome back")
    page.get_by_label("Email address").fill("aarav@example.test")
    page.get_by_label("Password").fill("SampleOnly!99")
    click("Sign in")
    wait("Queued notebook")
    print("PASS signout, separate browser identity, login")
    assert not errors, errors
    go("")
    page.locator(".keys a").first.click()
    wait("category · Bills")
    wait("2 results")
    page.go_back()
    wait("Net cash flow")
    print("PASS chart filters and back navigation")
    page.route(
        "**/api/receipts/scan",
        lambda x: x.fulfill(
            json={
                "parsedData": {
                    "vendor": "Simulated Store",
                    "amount": 89.5,
                    "category": "Food",
                }
            }
        ),
    )
    click("Add expense")
    click("Scan receipt")
    page.locator("input[type=file]").set_input_files(
        {"name": "receipt.png", "mimeType": "image/png", "buffer": b"synthetic"}
    )
    wait("Draft only")
    assert page.get_by_label("Description").input_value() == "Simulated Store"
    page.keyboard.press("Escape")
    print("PASS mocked receipt draft")
    page.evaluate("window.SpeechRecognition=window.webkitSpeechRecognition=undefined")
    click("Add expense")
    click("Voice entry")
    click("Record")
    wait("Voice recognition is unavailable")
    page.keyboard.press("Escape")
    print("PASS unsupported voice recovery")
    # Confirm a failed mutation leaves the amount editable.
    page.route(
        "**/api/income",
        lambda r: r.fulfill(status=400, json={"error": "Check this amount"}),
    )
    click("Add income")
    amount("500.15")
    page.locator("[role=dialog] .primary").click()
    wait("Check this amount")
    assert page.locator("[name=amount]").input_value() == "500.15"
    page.keyboard.press("Escape")
    page.unroute("**/api/income")
    print("PASS failed save keeps draft")
    go("/expenses")
    page.get_by_label("Search transactions").fill("notebook")
    click("Search")
    wait("1 results")
    click("Filters")
    page.once("dialog", lambda d: d.accept("Stationery"))
    click("Save filter")
    page.get_by_role("button", name="Stationery", exact=True).wait_for()
    click("Reset")
    page.get_by_role("button", name="Stationery", exact=True).click()
    wait("1 results")
    print("PASS saved search")
    go("/expenses")
    click("Add expense")
    amount("500")
    page.get_by_label("Description").fill("Editable item")
    save()
    wait("Editable item")
    click("Edit")
    amount("600.55")
    save()
    wait("600.55")
    click("Delete")
    click("Confirm delete")
    page.get_by_text("Editable item", exact=True).wait_for(state="hidden")
    print("PASS expense CRUD")
    go("/settings")
    page.get_by_label("Full name").fill("Aarav Patel")
    click("Save profile")
    wait("Aarav Patel")
    page.reload()
    wait("Aarav Patel")
    print("PASS profile persistence")
    go("/analytics")
    page.get_by_label("Period length").select_option("12")
    page.locator("tbody tr:nth-child(12)").wait_for()
    print("PASS twelve month trend")
    go("")
    page.route(
        "**/api/analytics/period*",
        lambda x: x.fulfill(status=401, json={"error": "Expired"}),
    )
    page.reload()
    wait("Welcome back")
    print("PASS expired session")
    for w in [360, 390, 768, 1024, 1440]:
        fit(w)
    page.get_by_text("Create a new account").click()
    for w in [360, 390, 768, 1024, 1440]:
        fit(w)
    print("PASS auth layouts")
    assert not errors, errors
    pwa = b.new_context(service_workers="allow")
    sw = pwa.new_page()
    sw.goto("http://localhost:3000/login", wait_until="networkidle")
    sw.wait_for_function(
        "navigator.serviceWorker.controller !== null || navigator.serviceWorker.ready.then(x=>!!x.active)",
        timeout=10000,
    )
    pwa.set_offline(True)
    sw.reload(wait_until="domcontentloaded")
    sw.get_by_text("Welcome back").wait_for(timeout=6000)
    print("PASS PWA install and offline app shell")

    pwa.set_offline(False)
    # Exercise update notification using only the ephemeral test build.
    from pathlib import Path

    worker = Path(__file__).resolve().parents[1] / "client/dist/sw.js"
    original = worker.read_bytes()
    try:
        worker.write_bytes(original + b"\n/* isolated update test */\n")
        sw.evaluate(
            "navigator.serviceWorker.ready.then(reg=>reg.update()).then(()=>true)"
        )
        sw.get_by_text("Update available", exact=True).wait_for(timeout=9000)
        sw.get_by_text("Reload & Update").click()
        sw.wait_for_function(
            "navigator.serviceWorker.ready.then(reg=>!reg.waiting)", timeout=9000
        )
        print("PASS PWA update notification and activation")
    finally:
        worker.write_bytes(original)
    print(
        "Console warnings and errors (includes intentional offline and 401)",
        set(console),
    )
    b.close()
