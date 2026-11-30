import type { Locale } from "@unform-ai/core";

interface Entry {
  title: Record<Locale, string>;
  body: Record<Locale, string>;
}

/** Short, plain-language explanations used in Local demo mode (and as grounding for Gemini). */
export const GLOSSARY: Record<string, Entry> = {
  processor: {
    title: { "en-IN": "What is a processor?", "hi-IN": "Processor क्या होता है?" },
    body: {
      "en-IN":
        "The processor (chipset) is the phone's brain. It runs apps, games and the camera. A newer, smaller-nm chipset is usually faster and uses less battery. In this demo the performance score (0–100) is a rough tier we assigned from the chipset class — it is not a real benchmark.",
      "hi-IN":
        "Processor यानी chipset, फ़ोन का दिमाग होता है। यही apps, games और camera चलाता है। नया और कम nm वाला chipset आमतौर पर तेज़ होता है और battery कम खाता है। इस demo में performance score (0 से 100) chipset की category से दिया गया अंदाज़ा है, असली benchmark नहीं।",
    },
  },
  ram: {
    title: { "en-IN": "What is RAM?", "hi-IN": "RAM क्या होती है?" },
    body: {
      "en-IN": "RAM is short-term working memory. More RAM (8 GB or more) lets you keep more apps open without them reloading. It is different from storage, which holds your photos and apps.",
      "hi-IN": "RAM फ़ोन की working memory है। ज़्यादा RAM (8 GB या उससे ऊपर) से कई apps एक साथ खुले रहते हैं और बार-बार reload नहीं होते। यह storage से अलग है, storage में photos और apps रखे जाते हैं।",
    },
  },
  storage: {
    title: { "en-IN": "What is storage?", "hi-IN": "Storage क्या होता है?" },
    body: {
      "en-IN": "Storage (for example 128 GB) is where apps, photos and videos are saved. 128 GB suits most people; heavy photo or video users may prefer 256 GB.",
      "hi-IN": "Storage (जैसे 128 GB) में apps, photos और videos save होते हैं। ज़्यादातर लोगों के लिए 128 GB काफ़ी है; बहुत photos या videos रखने वालों के लिए 256 GB बेहतर है।",
    },
  },
  battery: {
    title: { "en-IN": "What does mAh mean?", "hi-IN": "Battery में mAh का मतलब?" },
    body: {
      "en-IN": "mAh is battery capacity. 5000 mAh typically lasts a full day; 6000 mAh gives extra headroom. Real battery life also depends on the chipset, display and usage.",
      "hi-IN": "mAh battery की capacity है। 5000 mAh आमतौर पर पूरा दिन चलती है, 6000 mAh थोड़ा और backup देती है। असली backup chipset, display और इस्तेमाल पर भी निर्भर करता है।",
    },
  },
  camera: {
    title: { "en-IN": "Do more megapixels mean a better camera?", "hi-IN": "क्या ज़्यादा megapixel मतलब बेहतर camera?" },
    body: {
      "en-IN": "Megapixels (MP) are a specification, not proof of photo quality. Sensor size, lens, image processing and low-light performance matter as much. A 50 MP camera can beat a 108 MP one. Unform ranks by MP only because it is the spec available in this demo catalog.",
      "hi-IN": "Megapixel (MP) सिर्फ़ एक spec है, photo quality का सबूत नहीं। Sensor का size, lens, processing और कम रोशनी में performance भी उतने ही ज़रूरी हैं। 50 MP camera कई बार 108 MP से बेहतर होता है। Unform यहाँ MP से इसलिए rank करता है क्योंकि demo catalog में यही spec है।",
    },
  },
  display: {
    title: { "en-IN": "AMOLED vs LCD", "hi-IN": "AMOLED और LCD में फ़र्क" },
    body: {
      "en-IN": "AMOLED/pOLED screens show deeper blacks and richer colours and often save battery on dark themes. LCD screens are cheaper and can be brighter for the price.",
      "hi-IN": "AMOLED/pOLED screen में काला रंग गहरा और colours ज़्यादा अच्छे दिखते हैं, dark theme पर battery भी बचती है। LCD सस्ती होती है।",
    },
  },
  refresh_rate: {
    title: { "en-IN": "What is refresh rate (Hz)?", "hi-IN": "Refresh rate (Hz) क्या है?" },
    body: {
      "en-IN": "Refresh rate is how many times per second the screen updates. 120 Hz makes scrolling and games feel smoother than 60 or 90 Hz, at a small battery cost.",
      "hi-IN": "Refresh rate बताता है कि screen एक second में कितनी बार update होती है। 120 Hz पर scrolling और games 60 या 90 Hz से ज़्यादा smooth लगते हैं, थोड़ी battery ज़्यादा लगती है।",
    },
  },
  five_g: {
    title: { "en-IN": "Do I need 5G?", "hi-IN": "क्या 5G ज़रूरी है?" },
    body: {
      "en-IN": "5G gives faster mobile data where your operator has 5G coverage. If you keep phones for several years, a 5G phone is a safer choice.",
      "hi-IN": "जहाँ आपके operator का 5G network है, वहाँ 5G से internet तेज़ चलता है। अगर फ़ोन कई साल चलाना है, तो 5G फ़ोन लेना बेहतर है।",
    },
  },
  performance_score: {
    title: { "en-IN": "What is the demo performance score?", "hi-IN": "Demo performance score क्या है?" },
    body: {
      "en-IN": "It is a qualitative 0–100 tier that the Unform team assigned from each fictional phone's chipset class, only for this demo. It is not a benchmark result and should not be quoted as one.",
      "hi-IN": "यह 0 से 100 का एक अंदाज़न tier है जो Unform team ने हर काल्पनिक फ़ोन के chipset class से सिर्फ़ इस demo के लिए दिया है। यह कोई benchmark result नहीं है।",
    },
  },
  demo: {
    title: { "en-IN": "Is this real shopping?", "hi-IN": "क्या यह असली shopping है?" },
    body: {
      "en-IN": "No. Every phone here is fictional demo data, prices are not live retailer prices, and checkout only creates a simulated order. No payment or delivery happens.",
      "hi-IN": "नहीं। यहाँ हर फ़ोन काल्पनिक demo data है, prices असली दुकानों के नहीं हैं, और checkout सिर्फ़ simulated order बनाता है। कोई payment या delivery नहीं होती।",
    },
  },
  general: {
    title: { "en-IN": "How can I help?", "hi-IN": "मैं कैसे मदद करूँ?" },
    body: {
      "en-IN": "I can explain phone specs such as processor, RAM, storage, battery (mAh), camera megapixels, display and refresh rate, 5G, or answer which visible phone is best for battery, camera or performance.",
      "hi-IN": "मैं processor, RAM, storage, battery (mAh), camera megapixel, display, refresh rate और 5G जैसी चीज़ें समझा सकता हूँ, या बता सकता हूँ कि दिख रहे फ़ोनों में battery, camera या performance में कौन सबसे अच्छा है।",
    },
  },
};
