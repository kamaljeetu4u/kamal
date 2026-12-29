# Automatic delivery — 4 step

Iske baad student pay karega aur PDF usko khud mil jaayegi. Aapko kuch nahi karna.
Kharcha: **zero**. Cloudflare ka free plan kaafi hai.

---

## Step 1 — Ek button dabao  (3 minute)

Ye link kholo:

**https://deploy.workers.cloudflare.com/?url=https://github.com/kamaljeetu4u/kamal/tree/main/worker**

- Cloudflare par account banao (free, email se)
- **Deploy** dabao

Cloudflare khud bana dega:
- Worker (delivery service)
- R2 bucket `bpharmnotes-files` (notes yahan rakhenge)
- KV `bpharmnotes_orders` (kaun sa order kitni baar download hua)

Deploy ke baad ek address milega, jaise
`https://bpharmnotes-delivery.aapka-naam.workers.dev`
**Use copy kar lo.**

---

## Step 2 — Razorpay ki keys daalo  (5 minute)

**Razorpay me:** Account & Settings → **API Keys** → *Generate Live Key*
Key Id aur Key Secret mil jaayenge. **Secret dobara nahi dikhta — abhi save kar lo.**

**Cloudflare me:** Workers & Pages → `bpharmnotes-delivery` → **Settings** → **Variables and Secrets**

Teen cheezein **Secret** type me add karo (Text mat chunna):

| Naam | Value |
|---|---|
| `RZP_KEY_ID` | Razorpay ka Key Id |
| `RZP_KEY_SECRET` | Razorpay ka Key Secret |
| `RZP_WEBHOOK_SECRET` | koi bhi lamba password jo aap banao |

Phir **Razorpay → Settings → Webhooks → Add New Webhook**:
- URL: `https://bpharmnotes-delivery.aapka-naam.workers.dev/webhook`
- Secret: wahi jo abhi `RZP_WEBHOOK_SECRET` me daala
- Event: `payment.captured`

---

## Step 3 — Notes R2 me daalo  (20 minute)

Cloudflare → **R2** → `bpharmnotes-files` → **Upload**

`R2-1-Semester-Packs.zip` aur `R2-2-Subject-Packs.zip` apne laptop par unzip karo,
aur andar ki saari .zip file R2 me daal do. **Naam bilkul wahi rakhna:**

```
Semester1-English.zip        Semester1-English-Hinglish.zip
Semester2-English.zip        Semester2-English-Hinglish.zip
...                          ...
Semester8-English.zip        Semester8-English-Hinglish.zip
```

Subject wale packs `subjects/` folder ke andar daalna:
```
subjects/BP104T-English.zip
subjects/BP104T-English-Hinglish.zip
...
```

> Bucket ko **public mat karna**. Private hi rakhna — Worker khud padh lega.

---

## Step 4 — Mujhe worker ka address bhej do

Bas wo ek line bhej do:
`https://bpharmnotes-delivery.aapka-naam.workers.dev`

Main `config.js` me daal kar push kar dunga. Uske baad:

```
Student "Buy ₹299" dabata hai
   → Razorpay par pay karta hai
   → thanks page par aata hai
   → Worker Razorpay se poochta hai "ye payment sach me hua?"
   → sahi nikla to PDF seedha download ho jaati hai
```

Raat ke 2 baje order aaye to bhi, aapko uthna nahi padega.

---

## Safety — apne aap handle hoti hai

| Khatra | Kya rokta hai |
|---|---|
| Bina paise diye file le lena | File ka link banta hi nahi. Worker payment verify karke hi bhejta hai |
| Ek payment id se doosra pack lena | Payment pehle pack se bandh jaata hai |
| ₹49 dekar ₹299 wala pack | Amount check hota hai |
| "Pending" payment par file lena | Sirf `captured` chalta hai |
| Link WhatsApp group me baantna | Ek payment se 6 download, phir band |
| Card/UPI detail chori | Wo aapke paas aati hi nahi |
| Nakli webhook | Signature constant-time me check hota hai |

Jo code nahi rok sakta: khareedne wala khud file kisi ko de de.
Isliye **har page par aapke naam ka watermark** laga hua hai.

---

## Agar atak jao

Worker ka address browser me kholo — `{"ok":true,...}` aana chahiye.
Nahi aaya to Settings → **Bindings** me `FILES` aur `ORDERS` sahi jude nahi hain.

`config.js` me `deliveryApi` khaali rahega to thanks page WhatsApp par bhej dega —
site chalti rahegi, bas delivery haath se karni padegi.
