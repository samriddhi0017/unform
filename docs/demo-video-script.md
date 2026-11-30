# Unform: demo video script (target 2:45, hard limit 3:00)

**Story in one line:** software makes people learn its menus. Unform lets people say what they need, in their own mix of Hindi and English, and builds the screen for that request.

**What the judges must see:**
1. It is truly voice-first: real Wispr Flow dictation, with no typing on camera.
2. The interface itself changes with the request. This is not a chatbot reply.
3. It works end to end: discovery, correction, comparison, checkout, receipt, refresh.
4. It is an engine, not a shopping app.

---

## Before recording (5 minutes)

- Use **https://unform-iota.vercel.app/experience** in an incognito window at 1440 px wide or larger, zoom at 100%.
- Press **Reset**. Turn **Voice ON** (header switch) so Sarvam Bulbul speaks the replies.
- Wispr Flow is running. Do one test dictation and delete it.
- The screen recorder captures **system audio and mic**. Check that Sarvam's voice is audible in a test clip.
- Close notifications, other tabs and anything personal on screen.
- Keep the Wispr Flow overlay visible on screen in at least the first two dictations.
- **For every dictation:** click the input, press the Flow shortcut, speak, release, then click **Send**.

Speak the voiceover calmly. Dictated lines are in **bold**, and you speak them exactly as written.

---

## Scene 1: the problem (0:00–0:20)

**Screen:** landing page hero, with the auto-playing replay running behind it.

**Voiceover:**
> "Every day, millions of Indians shop, book and apply online through screens full of filters, menus and English jargon. They know exactly what they want. The software just doesn't understand them.
> This is Unform. You say what you need, and the interface builds itself around you."

**Action:** click **Try the experience**, then **Start**. The greeting plays: "Namaste! Aaj aap kya karna chahenge?"

---

## Scene 2: voice in, interface out (0:20–0:50)

**Dictate:** **"Mujhe 20,000 rupaye tak ka phone chahiye, battery achhi ho aur camera bhi decent ho."**

**Screen:** the violet "Aapke liye interface bana raha hoon…" shimmer, then the ranked cards. Battery and camera are the big numbers on each card. Point at the Unform lens on the right.

**Voiceover:**
> "I dictated that with Wispr Flow, in Hinglish. Gemini turned it into a structured intent: budget twenty thousand, battery first, then camera. The lens on the right shows exactly what ran: one registered server action. The products come from our database, never from the model."

**Dictate:** **"Budget 25,000 kar do, lekin Samsung ke phones mat dikhana."**

**Screen:** the "क्या बदला" (what changed) strip animates in: Budget ₹20,000 → ₹25,000 · Samsung हटाया · priorities kept.

**Voiceover:**
> "I correct myself the way people actually talk. Only what I changed, changes, and the screen tells me what's different."

---

## Scene 3: the core idea, the interface reshapes (0:50–1:20)

**Dictate:** **"Sirf best wala dikhao."**
**Screen:** the grid morphs into one large spotlight phone.

**Dictate:** **"Simple karke dikhao, bade akshar mein."**
**Screen:** large type, plain Hindi labels, fewer specs.

**Voiceover:**
> "Same data, a completely different interface, just because I asked differently. One best pick. Then a simple view with large text, for my father, who has never used a filter in his life. This is what Unform is: the request decides the screen."

**Dictate:** **"Pehle aur teesre phone ka comparison dikhao."**
**Screen:** head-to-head comparison bars.

**Voiceover:**
> "'First and third' means what's on my screen right now. Not a paragraph of text, a real comparison."

---

## Scene 4: decide and finish the task (1:20–1:55)

**Dictate:** **"Processor kya hota hai?"**
**Voiceover:** "A doubt mid-way gets a short answer in my language, and my comparison stays put."

**Dictate:** **"Pehle wale phone ki photo bada karke dikhao."**
**Screen:** the large detail page with the big phone image and full specs.

**Dictate:** **"Yeh wala select karo."** → **"Do chahiye."** → **"Haan, confirm karo."**
**Screen:** order summary, quantity 2, total, then the receipt with an `UNF-…` reference.

**Voiceover:**
> "Selecting, quantity and checkout, all by voice. Unform reads back the total and asks before anything consequential. Only an explicit 'haan' creates the order. It's simulated, so no payment, and it can't be confirmed twice."

**Action:** refresh the page. The receipt is still there. *(1 second, no voiceover needed.)*

**Dictate:** **"Mera order dikhao."**
**Screen:** order history.

---

## Scene 5: it's an engine, not a shopping app (1:55–2:25)

**Dictate:** **"Kya kar sakte ho?"**
**Screen:** the action menu: Find · Change the view · Decide · Your account.

**Voiceover:**
> "Shopping is only our first demonstration. Under the hood, Unform is reusable infrastructure. An app registers its own actions and data, and Unform turns speech into the right screen: lists, comparisons, detail pages, order history, explanations, confirmations."

**Action:** open **/store** (5 s). A normal storefront on the left, the "Ask Unform" panel on the right on the same session. Then open **/developer → Components** (5 s): JSON on one side, rendered component on the other.

**Voiceover:**
> "Here, an ordinary store keeps its own UI and plugs Unform in. For developers there's a TypeScript SDK, a React renderer and a validated JSON component protocol. The model only proposes. The server validates every action."

---

## Scene 6: impact and close (2:25–2:45)

**Screen:** landing page "Everyday access for all" section, then back to the receipt.

**Voiceover:**
> "India has hundreds of millions of people for whom today's apps are a barrier: older adults, first-time smartphone users, people who think in Hindi or Hinglish. We'll reach them through the apps they already use, by giving developers Unform as an SDK and API. Next we're testing it with 100 users across ages and languages, targeting forty percent faster task completion.
> We don't want to teach a billion people how to use software. Unform changes how software works for them."

**End card (2 s):** Unform · unform-iota.vercel.app · github.com/samriddhi0017/unform

---

## Timing and cut list

| Scene | Target | If running long, cut |
|---|---|---|
| 1 Problem | 0:20 | shorten the opening line |
| 2 Voice → interface | 0:30 | — (keep) |
| 3 Reshape | 0:30 | — (this is the core; keep) |
| 4 Finish the task | 0:35 | drop "Processor kya hota hai?" and "Mera order dikhao" |
| 5 Engine | 0:30 | drop /developer, keep /store |
| 6 Impact | 0:20 | drop the 100-user sentence |

Each dictation plus response takes about 8–10 s. Cut the dead time while Flow transcribes, but **never cut between a dictation and its result**, so it's visibly real.

## Honesty rules (consistency with code and deck)

- Say "simulated order", "demo catalog" and "first demonstration". Never say "real purchase" or "live prices".
- The 40% figure is a **target** from our plan, not a measured result.
- If a turn shows "Rule-based fallback" in the lens, leave it in. The app is being honest about it. Re-record only if a step fails.
- Don't claim other platform SDKs exist. Say "SDK and API", and "React today".
- Upload to YouTube as **Unlisted**, then open the link in incognito to check it plays.
