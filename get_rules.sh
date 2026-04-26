#!/bin/bash
cat editor.js | awk '/function preload\(\) \{/ {flag=1} /function rotatePieces\(/ {flag=0} flag'
