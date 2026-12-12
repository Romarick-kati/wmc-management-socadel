"""Reception (step 1): channels, channel details, attachments at registration, who/when, channel statistics.
Usage: python api_reception_test.py [http://localhost:8080]   (pip install requests)"""
import sys, time, struct, zlib, requests
from wmc_roles import session
B = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080") + "/api"
SFX = str(int(time.time())); ok = fail = 0
def check(n, c, x=""):
    global ok, fail; ok += bool(c); fail += (not c); print(("PASS " if c else "FAIL ") + n + ("" if c else f"  -> {x}"))
def login(e): return session(e)
OP, AD = login("operateur"), login("admin")
H = lambda t: {"Authorization": f"Bearer {t}"}
requests.put(B + "/settings/assessment.safety_levels", json={"value": []}, headers=H(AD))

CHANNELS = ["phone", "sms", "whatsapp", "email", "radio", "internal_app", "internal_app", "customer_request", "agent_report", "other"]
r = requests.post(B + "/incidents", json={"channel": "internal_app", "source": "contact_center", "location": "Akwa " + SFX}, headers=H(OP))
check("internal application channel accepted", r.status_code == 201, r.text[:200])
inc = r.json()["incident_id"]
d = requests.get(B + f"/incidents/{inc}", headers=H(OP)).json()["incident"]
check("channel stored", d["channel"] == "internal_app", d)
check("channel details are no longer asked", d.get("channel_detail") in (None, ""))
check("phone call without the caller number is refused", requests.post(B + "/incidents", json={"channel": "phone"}, headers=H(OP)).status_code == 422)
check("phone call with the caller number is accepted", requests.post(B + "/incidents", json={"channel": "phone", "reporter_phone": "6 99 00 11 22"}, headers=H(OP)).status_code == 201)
check("who recorded the incident is shown", requests.get(B + f"/incidents/{inc}", headers=H(OP)).json()["incident"].get("created_by_name") == "Opérateur WMC")
check("recording time kept apart from reception time", bool(d["created_at"]) and bool(d["received_at"]))
check("every authorised channel is accepted (phone needs its number)", all(requests.post(B + "/incidents", json={"channel": c, "reporter_phone": "6 99 00 11 22"}, headers=H(OP)).status_code == 201 for c in CHANNELS))
check("unknown channel refused", requests.post(B + "/incidents", json={"channel": "pigeon"}, headers=H(OP)).status_code == 422)

# Attachments at reception (same endpoint the registration form uses)
raw = b"\x00\xff\x00\x00"; ch = lambda t_, dd: struct.pack(">I", len(dd)) + t_ + dd + struct.pack(">I", zlib.crc32(t_ + dd) & 0xffffffff)
png = b"\x89PNG\r\n\x1a\n" + ch(b"IHDR", struct.pack(">IIBBBBB", 1, 1, 8, 2, 0, 0, 0)) + ch(b"IDAT", zlib.compress(raw + b"\x00\x00")) + ch(b"IEND", b"")
up = requests.post(B + f"/incidents/{inc}/attachments", headers=H(OP), data={"category": "incident_photo"}, files={"files[]": ("poteau.png", png, "image/png")})
check("photo attached at reception", up.status_code == 201 and up.json()["saved"], up.text[:150])
lst = requests.get(B + f"/incidents/{inc}/attachments", headers=H(OP)).json()["data"]
check("attachment listed with uploader", any(a["original_name"] == "poteau.png" and a["uploaded_by_name"] for a in lst))

# Statistics and export
st = requests.get(B + "/stats", headers=H(OP)).json()["incidents"]["by_channel"]
check("statistics count the internal application channel", st.get("internal_app", 0) >= 1, st)
csv = requests.get(B + "/export/incidents.csv", headers=H(login("superviseur"))).content.decode("utf-8-sig")
check("export has the channel column and no channel detail", "Canal" in csv.splitlines()[0] and "Précision" not in csv.splitlines()[0])
print(f"\n{ok} passed, {fail} failed"); sys.exit(1 if fail else 0)
