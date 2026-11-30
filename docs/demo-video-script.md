# Unform: demo video script (target ~2:50 · hard limit 3:00)

**Tone:** a real person casually showing a friend something cool. The voiceover and fillers are in English: short, relaxed, slightly informal. The dictation is natural Hinglish, the way you'd actually say it, with "yaar", "na" and "hmm" included.

Every dictated line below was tested on the live engine (Gemini) on 30 Nov and gives the screen described.

---

## Setup (2 minutes)

- Use **https://unform-iota.vercel.app** in an incognito window, desktop, zoom 100%.
- Open `/experience` once, press **Reset**, switch **Voice ON**, then go back to `/`.
- Make sure Wispr Flow is running and its overlay is visible.
- **For every dictation:** click the input → Flow shortcut → speak → release → **Send**. Never type.
- Record mic and system audio together. Say the fillers **live** while recording; it sounds more natural than a dubbed voiceover.
- Leave a 1-second pause after each Send so the screen change is visible.

`Filler:` lines are spoken casually to the camera. **Bold lines** are dictated with Wispr Flow, exactly as written.

---

## 0:00–0:20 · Intro (landing page)

**Screen:** landing page hero, with the replay playing.

> "Okay, so, every app has its own menus, filters, forms… and we're all expected to just figure them out.
> We flipped that. This is **Unform**. It's an interface engine developers plug into their apps and websites. You just say what you need, and the app reshapes itself around you."

**Action:** hover over **Try the experience**.

`Filler:` "Let me just show you how it actually feels."

**Action:** click **Try the experience** → **Start**. The greeting plays ("Namaste! Aaj aap kya karna chahenge?").

`Filler:` "So it greets me… and now I'll talk to it using Wispr Flow. No typing, I promise."

---

## 0:20–0:45 · Discover

`Filler:` "Let's say I want a new phone."

**Dictate:** **"Hi! Mujhe ek naya phone lena hai, budget around 20k hai. Battery achhi chahiye, aur camera bhi theek-thaak ho."**

**Screen:** shimmer ("Aapke liye interface bana raha hoon…"), then cards where battery and camera are the big numbers. The Unform lens fills in on the right.

`Filler:` "See? I just talked normally, in Hinglish. Wispr Flow put my words into the box, and Unform figured out the budget and that battery matters most, then camera. Every card leads with exactly that.
And on the right you can see what actually happened: my words became an intent, and one real server action ran. The phones come from the app's catalog, not from the AI."

---

## 0:45–1:00 · Change of mind

`Filler:` "Hmm, actually, I can stretch my budget a bit."

**Dictate:** **"Actually budget 25 hazaar tak chalega, aur Samsung wale mat dikhao yaar."**

**Screen:** the "क्या बदला" strip (₹20,000 → ₹25,000 · Samsung हटाया · priorities kept), and the cards re-rank.

`Filler:` "And it only changed what I changed. It even tells me what's different. My battery-first thing is still there."

---

## 1:00–1:13 · Explore

`Filler:` "I kinda want to see everything though."

**Dictate:** **"Aur options dikhao na, sab dekhna hai."**

**Screen:** the cards become a compact list of 12 phones.

`Filler:` "Notice I never said 'make it a list'. It just knew a list is easier to scroll through."

---

## 1:13–1:33 · Compare

`Filler:` "Okay, now I'm confused. Too many options."

**Dictate:** **"Hmm, inme se battery ke liye kaunsa better hai?"**

**Screen:** a 3-way comparison with animated battery meters, and an answer card naming the winner.

`Filler:` "So it pulled the three best ones for battery and put them side by side. That's an actual comparison screen, not a wall of text."

---

## 1:33–1:45 · Understand *(cut first if long)*

**Dictate:** **"Processor kya hota hai waise?"**

**Screen:** a short Hindi explanation card. The comparison stays underneath.

`Filler:` "Simple answer, in my language… and my comparison is still right there."

---

## 1:45–1:58 · Inspect

`Filler:` "That first one looks good. Let me see it properly."

**Dictate:** **"Pehle wale ki photo dikhao na, details bhi."**

**Screen:** a big detail page: large phone image, price, battery first, full specs.

`Filler:` "Nice, a proper big view with everything."

---

## 1:58–2:25 · Order (complete flow)

`Filler:` "Okay, I'm sold."

**Dictate:** **"Okay, yahi wala le leti hoon. Do chahiye."**

**Screen:** an order summary for that phone, quantity 2, total. Sarvam reads it back.

`Filler:` "One sentence, it picked the phone *and* the quantity. And it reads the total back and waits. Nothing happens until I say yes."

**Dictate:** **"Haan haan, confirm kar do."**

**Screen:** the receipt with an `UNF-…` reference, labelled simulated.

`Filler:` "Done. It's a simulated order, so no real payment. And watch…"

**Action:** refresh the page. The receipt is still there.

`Filler:` "…still there after a refresh."

---

## 2:25–2:40 · Same engine inside a normal store

**Action:** open **/store**.

`Filler:` "Now here's the bigger idea. This is a regular online store. It kept its own design, and just added Unform on the side."

**Dictate (into the Ask Unform panel):** **"Mere papa ke liye phone dekhna hai, 15 hazaar tak. Unhe zyada features samajh nahi aate, bas battery lambi chale."**

**Screen:** a simple, large-type view led by battery, inside the store.

`Filler:` "Because I said it's for my dad, it made everything simpler: bigger text, fewer specs."

---

## 2:40–2:55 · Developers + outro

**Action:** open **/developer → Components** for about 4 s, then go back to the landing page.

> "For developers, you register your own actions and data, and Unform sends back validated interface components through an SDK and API. React today. The AI only suggests; the server checks everything.
> Phones are just our first demo; the same engine is built for education, healthcare, travel, public services.
> We don't want to teach a billion people how to use software. Unform makes software work for them."

**End card (2 s):** Unform · unform-iota.vercel.app · github.com/samriddhi0017/unform · Team SamSeung

---

## Timing

| Scene | Length | Running total |
|---|---|---|
| Intro + click through | 0:20 | 0:20 |
| Discover | 0:25 | 0:45 |
| Change of mind | 0:15 | 1:00 |
| Explore | 0:13 | 1:13 |
| Compare | 0:20 | 1:33 |
| Understand | 0:12 | 1:45 |
| Inspect | 0:13 | 1:58 |
| Order + refresh | 0:27 | 2:25 |
| Store | 0:15 | 2:40 |
| Developers + outro | 0:15 | 2:55 |

**Over 2:58? Cut in this order:**
1. Understand: −12 s
2. Explore: −13 s
3. The /developer shot (keep the line over the landing page): −4 s
4. The second half of the Discover filler (the "on the right you can see…" part): −8 s

Never cut between a dictation and its result.

## Keep it honest

- Say "simulated order", "demo catalog" and "first demo". There are no real purchases and no live prices.
- Wispr Flow does the speech-to-text; Unform gets the text. Never say Unform is "listening".
- "SDK and API, React today". Don't claim other platform SDKs.
- Other fields (education, healthcare…) are what the engine is **built for**, not integrations that exist today.
- If the lens shows "Rule-based fallback" on a turn, it's fine to keep. Re-record only if a screen comes out wrong.
