# How to use

## Default to today and auto-name:
- npm run prompt:build -- --repo "D:\AI\your-project"
- Creates prompts/prompt-YYYY-MM-DD-wW-dD.md and prompts/prompt-latest.md

## Specific day or date:
- npm run prompt:build -- --day 15 --repo "D:\AI\your-project"
- npm run prompt:build -- --week 3 --weekday 3 --repo "D:\AI\your-project"
- npm run prompt:build -- --date 2025-08-30 --repo "D:\AI\your-project"

## Options:
- --outdir my-prompts to change folder
- --overwrite to replace existing dated file
- --no-latest to skip writing prompt-latest.md
- --out path/to/custom.md to control exact filename (disables auto-naming)