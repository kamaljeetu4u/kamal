========================================================
  _private  --  yahan kya rakhna hai
========================================================

Ye folder bahar se nahi khulta (.htaccess usi ke liye hai).
Notes yahan rakhne se koi bina paise diye nahi le sakta.

Andar ka structure aisa hona chahiye:

  _private/
    secrets.php                 <- Razorpay keys (example file se banao)
    notes/
      Semester1-English.zip
      Semester1-English-Hinglish.zip
      ... (saare 16)
      subjects/
        BP104T-English.zip
        BP104T-English-Hinglish.zip
        ... (saare 100)
    orders/                     <- apne aap ban jaayega, haath mat lagana


KAISE BHARNA HAI
----------------
1. secrets.example.php ka naam badal kar secrets.php karo
   File Manager -> right-click -> Rename
2. Usme Razorpay ki Key Id aur Key Secret daal do (Edit -> Save)
3. notes/ folder banao
4. R2-1-Semester-Packs.zip unzip karke 16 file notes/ me daal do
5. R2-2-Subject-Packs.zip unzip karke subjects/ folder notes/ ke andar daal do


CHECK KARNE KE LIYE
-------------------
Browser me kholo:
  https://bpharmnotes.com/deliver.php?a=health
  ->  {"ok":true,...}   aana chahiye

Aur ye kholo:
  https://bpharmnotes.com/_private/secrets.php
  ->  403 Forbidden aana chahiye.  Agar kuch bhi dikhe to turant batao.
