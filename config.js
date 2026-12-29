/* ============================================================
   bpharmnotes.com  --  CONFIG
   Sirf yahi file edit karni hai. app.js ko haath mat lagana.
   ============================================================ */

window.SITE = {

  /* -- 1. AAPKI DETAILS (footer aur policy pages me dikhti hain) -- */
  owner    : "",                      // poora naam, jaise "Kamal Jeet Khalsa"
  brand    : "bpharmnotes.com",
  email    : "",                      // jaise "support@bpharmnotes.com"
  whatsapp : "918979024991",          // country code ke saath, + ke bina
  city     : "",                      // jaise "Bareilly, Uttar Pradesh"
  address  : "",                      // poora address (policy page ke liye zaroori hai)

  /* -- 2. PRICE -- */
  price : {
    eng  : { subject: 49, semester: 199 },
    hing : { subject: 69, semester: 299 }
  },

  /* -- REAL STUDENT REVIEWS --
     Khaali rahega to ye section site par dikhega hi nahi.
     Jab kisi student ka asli message aaye (aur wo haan kahe), yahan daal dena:
        { text:"...", name:"Ritika S.", meta:"3rd sem, AKTU" }
     Sirf asli message daalna. Banaye hue review ek din me pakde jaate hain,
     aur payment gateway isi par account band kar deta hai.                     */
  reviews : [],

  /* -- 3a. RAZORPAY PAYMENT LINKS  (4 link, fixed amount) --
     Razorpay Dashboard -> Payment Links -> "Create Payment Link"
     Har amount ka ek link banao aur yahan paste kar do:
         49  -> subEng     69  -> subHing
         199 -> semEng    299 -> semHing
     Jo khaali chhoda, wo button neeche wale razorpay.me par chala jaayega
     (wahan student khud amount likhega).                                   */
  payLinks : {
    subEng  : "https://rzp.io/rzp/gw9r1qTU",   // Rs 49  - ek subject, English
    subHing : "https://rzp.io/rzp/DruVOca",    // Rs 69  - ek subject, English + Hinglish
    semEng  : "https://rzp.io/rzp/IFIBt5r9",   // Rs 199 - poora semester, English
    semHing : "https://rzp.io/rzp/jVXBCQQw"    // Rs 299 - poora semester, English + Hinglish
  },

  /* -- 3b. RAZORPAY.ME (backup) --
     Isme amount pehle se nahi bhara ja sakta -- student khud type karta hai. */
  razorpayMe : "https://razorpay.me/@bpharmnotes",

  /* -- 3c. DELIVERY SERVICE (Cloudflare Worker ka address) --
     Worker deploy karne ke baad uska URL yahan paste karna, jaise
        "https://bpharmnotes-delivery.<aapka-naam>.workers.dev"
     Iske bina thanks page WhatsApp par bhej deta hai.  */
  deliveryApi : "",

  /* -- 3b. PRODUCT LINKS  <-- automation yahin se chalta hai --
     Razorpay Dashboard -> Payment Pages -> har pack ka ek page banao.
     Us page me "Redirect after payment" me ye daalna:
         https://bpharmnotes.com/thanks.html#sem3-hing
     Phir us page ka link yahan paste kar dena. Tab delivery poori tarah apne aap ho jaayegi.
     Jo khaali hai, wo button upar wale razorpay.me link par chala jaata hai.   */
  products : {
    sem1:{eng:"",hing:""}, sem2:{eng:"",hing:""},
    sem3:{eng:"",hing:""}, sem4:{eng:"",hing:""},
    sem5:{eng:"",hing:""}, sem6:{eng:"",hing:""},
    sem7:{eng:"",hing:""}, sem8:{eng:"",hing:""},
    all :{eng:"",hing:""}
  },

  /* -- 4. SINGLE SUBJECT KE PRODUCT LINKS (optional) --
     Shuruaat me khaali rehne do -- subject button WhatsApp par jaayega.
     Baad me jab fursat ho, subject code ke saamne link daalte jaana:
        "BP101T":{eng:"https://...", hing:"https://..."}            */
  subjects : {}

};

/* -------- SUBJECT LIST (badalni ho to yahan badlo) -------- */
window.SEMS = [
 {n:1, subs:[
  ["BP101T","Basics of Python Programming for Pharmaceutical Sciences"],
  ["BP102T","General Pharmacy"],
  ["BP103T","Healthcare Psychology and Communication Skills"],
  ["BP104T","Human Anatomy, Physiology and Pathophysiology I"],
  ["BP105T","Introduction to Pharmacognosy"],
  ["BP106T","Pharmaceutical Inorganic and Analytical Chemistry"]]},
 {n:2, subs:[
  ["BP201T","Applied Biostatistics and Data Analytics for Pharmaceutical Sciences"],
  ["BP202T","Biochemistry"],
  ["BP203T","Human Anatomy, Physiology and Pathophysiology II"],
  ["BP204T","Pharmaceutical Organic Chemistry"],
  ["BP205T","Pharmacognosy and Phytochemistry"],
  ["BP206T","Physical Pharmaceutics"]]},
 {n:3, subs:[
  ["BP301T","Pharmaceutical Organic Chemistry II"],
  ["BP302T","Physical Pharmaceutics I"],
  ["BP303T","Pharmaceutical Microbiology"],
  ["BP304T","Pharmaceutical Engineering"],
  ["KVE301","Universal Human Values and Professional Ethics"]]},
 {n:4, subs:[
  ["BP401T","Pharmaceutical Organic Chemistry III"],
  ["BP402T","Medicinal Chemistry I"],
  ["BP403T","Physical Pharmaceutics II"],
  ["BP404T","Pharmacology I"],
  ["BP405T","Pharmacognosy and Phytochemistry I"]]},
 {n:5, subs:[
  ["BP501T","Medicinal Chemistry II"],
  ["BP502T","Industrial Pharmacy I"],
  ["BP503T","Pharmacology II"],
  ["BP504T","Pharmacognosy and Phytochemistry II"],
  ["BP505T","Pharmaceutical Jurisprudence"]]},
 {n:6, subs:[
  ["BP601T","Medicinal Chemistry III"],
  ["BP602T","Pharmacology III"],
  ["BP603T","Herbal Drug Technology"],
  ["BP604T","Biopharmaceutics and Pharmacokinetics"],
  ["BP605T","Pharmaceutical Biotechnology"],
  ["BP606T","Pharmaceutical Quality Assurance"]]},
 {n:7, subs:[
  ["BP701T","Instrumental Methods of Analysis"],
  ["BP702T","Industrial Pharmacy II"],
  ["BP703T","Pharmacy Practice"],
  ["BP704T","Novel Drug Delivery Systems"]]},
 {n:8, subs:[
  ["BP801T","Biostatistics and Research Methodology"],
  ["BP802T","Social and Preventive Pharmacy"],
  ["BP803ET","Pharma Marketing Management"],
  ["BP804ET","Pharmaceutical Regulatory Science"],
  ["BP805ET","Pharmacovigilance"],
  ["BP806ET","Quality Control and Standardization of Herbals"],
  ["BP807ET","Computer Aided Drug Design"],
  ["BP808ET","Cell and Molecular Biology"],
  ["BP809ET","Cosmetic Science"],
  ["BP810ET","Pharmacological Screening Methods"],
  ["BP811ET","Advanced Instrumentation Techniques"],
  ["BP812ET","Dietary Supplements and Nutraceuticals"],
  ["BP813ET","Pharmaceutical Product Development"]]}
];
