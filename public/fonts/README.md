# Vazirmatn fonts / فونت‌های وزیرمتن

The three `Vazirmatn-*.woff2` files are not committed to the repo (binary assets).

سه فایل باینری فونت در مخزن گیت قرار داده نشده‌اند.

`app/globals.css` loads them from `/fonts/...` with a jsdelivr CDN fallback,
so the site renders correctly even without the local files.

To restore the local copies, run:

    bash scripts/fetch-fonts.sh
