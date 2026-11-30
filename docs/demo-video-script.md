# Unform: demo video script (target 2:45 · hard limit 3:00)

**The story:** software makes people learn its interfaces. With Unform, people say what they need, and developers use Unform to make the software they already have adapt to them.

**Judges must leave knowing three things:**
1. **Voice is the input.** The user speaks naturally through Wispr Flow and never types.
2. **The interface is the output.** The screen itself changes, not just a chatbot's words.
3. **Unform is infrastructure.** Developers plug it into apps and websites they already run. Shopping is only the first demonstration.

The user never uses UI words (list, grid, table, spotlight). Every screen below is **inferred** from what the person is trying to do. All of it was verified on the live engine with Gemini on 30 Nov.

---

## Recording setup (do this first)

- **URL:** https://unform-iota.vercel.app in an incognito window, desktop at 1440 px or wider, zoom 100%.
- **On `/experience`:** press **Reset**, then switch **Voice ON** (Sarvam Bulbul speaks the replies).
- **Wispr Flow** is running with its overlay visible. Every dictation: click the input → Flow shortcut → speak → release → **Send**. Never type.
- **Screen recorder:** capture mic and system audio.
- **Best method:** record the screen session first, with real dictation and Sarvam audio. Then record the **voiceover separately** and lay it over the pauses in editing. Lower Sarvam's volume under the narration after the first two replies.
- **If a turn shows "Rule-based fallback"** in the Unform lens, keep the take; it's honest. Re-record only if a step gives the wrong screen.

**Bold lines** are dictated exactly as written.

---

## 0:00–0:18 · The problem and what Unform is

**Screen:** landing page hero; let the auto-playing replay run for a few seconds.

**Voiceover:**
> "Every app makes you learn its menus, filters and forms before it lets you get anything done. We think it should be the other way round.
> Unform is a voice-first interface engine that developers add to the apps and websites they already have. People say what they need, and the interface reshapes itself around that."

**Action:** click **Try the experience** → **Start**. The greeting plays: "Namaste! Aaj aap kya karna chahenge?"

---

## 0:18–0:42 · Discover (Wispr Flow in, interface out)

**Dictate:** **"Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho."**

**Expected UI:**
1. The violet "Aapke liye interface bana raha hoon…" shimmer.
2. Ranked cards, with battery and camera as the big numbers on each card.
3. The Unform lens fills in: what you said → intent (Gemini) → `search_products` → `product_grid`.

**Voiceover:**
> "I'm not typing. Wispr Flow turns my Hinglish into text, right in this input. Unform takes it from there: Gemini reads my intent, a budget of twenty thousand with battery first, then camera, and the server runs one registered search. Notice the cards lead with exactly what I said matters. The products come from the app's own catalog, never from the model."

---

## 0:42–1:00 · Correct naturally

**Dictate:** **"Budget 25,000 kar do, lekin Samsung ke phones mat dikhana."**

**Expected UI:** the "क्या बदला" strip animates in (Budget ₹20,000 → ₹25,000 · Samsung हटाया · priorities kept), and the cards re-rank.

**Voiceover:**
> "I change my mind the way people actually speak. Only what I changed, changes, and the screen shows me what's different."

---

## 1:00–1:15 · Explore

**Dictate:** **"Aur options dikhao, sab dekhna hai."**

**Expected UI:** the six cards turn into an easy-to-scan **list of 12** matching phones ("+6 और विकल्प"). The filters are unchanged.

**Voiceover:**
> "I said I want to see everything, so Unform switches to a compact list that's easier to scan. I never asked for a list."

---

## 1:15–1:35 · Compare (a decision, not a command)

**Dictate:** **"Inme se battery ke liye kaunsa better hai?"**

**Expected UI:** a **comparison** of the three strongest battery candidates, with animated head-to-head meters. Above it is an answer card naming the winner from catalog data.

**Voiceover:**
> "When I'm unsure, Unform builds a decision screen: the three best candidates for battery, side by side, and a clear answer grounded in the data."

---

## 1:35–1:48 · Understand (context is kept)

**Dictate:** **"Processor kya hota hai?"**

**Expected UI:** a short Hindi explanation card. The comparison stays underneath.

**Voiceover:**
> "A doubt halfway through gets a simple answer in my language, and my comparison doesn't disappear."

*(Cut this scene first if you run long.)*

---

## 1:48–2:00 · Inspect

**Dictate:** **"Pehle wale ki photo aur details dikhao."**

**Expected UI:** a large **detail page** for comparison column #1: big phone image, price, battery first, then full specs.

**Voiceover:** "Asking about one phone opens it properly: a big picture and everything I need to decide."

---

## 2:00–2:25 · Decide, confirm, receipt (complete ordering)

**Dictate:** **"Yahi wala le leta hoon, do chahiye."**

**Expected UI:** an **order summary** for that exact phone, quantity **2**, with the total. Sarvam reads back the product and total.

**Dictate:** **"Haan, confirm karo."**

**Expected UI:** the **receipt** with an `UNF-…` reference, labelled simulated.

**Action:** refresh the browser. The receipt is still there.

**Voiceover:**
> "One sentence picks the phone and the quantity. Unform reads back the total and waits for an explicit 'haan' before anything consequential. The order is simulated, there's no payment, it can't be confirmed twice, and it's saved, so it survives a refresh."

---

## 2:25–2:40 · Same engine, inside an existing store

**Action:** open **/store**. A conventional storefront is on the left; the **Ask Unform** panel is on the right.

**Dictate (into the panel):** **"Mere papa ke liye phone dekhna hai, 15 hazaar tak, unhe zyada features samajh nahi aate, bas battery lambi chale."**

**Expected UI:** the panel shows a **simple, large-type** view led by battery, inside the store's own page.

**Voiceover:**
> "This is an ordinary store that kept its own design and added Unform. Because I said it's for my father, the interface becomes simpler, with bigger text and fewer specs."

---

## 2:40–2:52 · For developers, and the close

**Action:** open **/developer → Components** for about 4 s, showing the JSON next to the rendered component. Then go back to the landing hero.

**Voiceover:**
> "Developers register their own actions and data, and Unform returns validated interface components through an SDK and API, with React today. The model only proposes; the server validates every action. Shopping is our first demonstration; the same engine is built for education, healthcare, travel and public services.
> We don't want to teach a billion people how to use software. Unform changes how software works for them."

**End card (2 s):** Unform · unform-iota.vercel.app · github.com/samriddhi0017/unform · Team SamSeung

---

## Timing budget

Each dictated turn takes about 10–12 s on screen (speak 4–6 s, response 2–4 s, 2 s to look). The voiceover overlaps those waits.

| Scene | Length | Running total |
|---|---|---|
| Problem + intro | 0:18 | 0:18 |
| Discover | 0:24 | 0:42 |
| Correct | 0:18 | 1:00 |
| Explore | 0:15 | 1:15 |
| Compare | 0:20 | 1:35 |
| Understand | 0:13 | 1:48 |
| Inspect | 0:12 | 2:00 |
| Decide → confirm → receipt → refresh | 0:25 | 2:25 |
| Existing store | 0:15 | 2:40 |
| Developers + close | 0:12 | 2:52 |

**Cut list, in this order, if you're over 2:55:**
1. Understand ("Processor kya hota hai?"): −13 s
2. Explore ("Aur options dikhao"): −15 s
3. The /developer cut (keep the sentence over the landing page): −4 s
4. Shorten the opening voiceover to its second sentence: −6 s

Never cut between a dictation and its result; that's what proves it's real. Don't cut Correct, Compare, the ordering flow or the store scene.

## Honesty rules

- Say "demo catalog", "simulated order" and "first demonstration". There are no real purchases and no live prices.
- Wispr Flow does the speech-to-text; Unform receives the dictated text. Don't imply Unform records audio.
- "SDK and API, React today." Don't claim other platform SDKs exist.
- Other domains are the platform's **potential**, not integrations that exist today.
- No market-size or result numbers on camera. If you mention validation, say it's a plan: "we'll test with 100 users".
