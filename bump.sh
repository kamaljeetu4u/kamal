#!/bin/sh
# Browser purani copy na pakde, isliye har badlav ke baad file ka pata badalte hain.
V=$(date +%Y%m%d%H%M)
for f in $(grep -rl -E '(config|app)\.js|style\.css' --include='*.html' . | grep -v '^./lib'); do
  sed -i -E "s#(href=\"[^\"]*style\.css)(\?v=[0-9]+)?\"#\1?v=$V\"#g;
             s#(src=\"[^\"]*config\.js)(\?v=[0-9]+)?\"#\1?v=$V\"#g;
             s#(src=\"[^\"]*app\.js)(\?v=[0-9]+)?\"#\1?v=$V\"#g" "$f"
done
echo "version $V"
