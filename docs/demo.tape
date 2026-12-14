# Records docs/demo.mp4 + docs/demo.gif from one live 1Claw run: vhs docs/demo.tape (from the repo root).
# Then an ffmpeg pass adds the animated build-log intro and "What I learned" outro.
Output docs/demo.mp4
Output docs/demo.gif
Set Shell bash
Set FontSize 18
Set Width 1280
Set Height 720
Set Padding 28
Set Margin 24
Set MarginFill "#d79921"
Set BorderRadius 10
Set WindowBar RingsRight
Set WindowBarSize 36
Set TypingSpeed 25ms
Set Theme "Gruvbox Light"
Set WaitPattern /build \$$/

Hide
Type "export PS1='\[\e[1;33m\]build\[\e[0m\] \$ ' && clear" Enter
Show
Type "# 01 goal: a daily Discord digest whose Gemini key and webhook URL never sit in CI or .env" Enter
Type "cut -d= -f1 .env | grep -v '#'   # names only: agent key, vault id, my GitHub user" Enter Sleep 3s
Type "# 02 run: it reads both secrets from 1Claw right before it uses them" Enter
Type "npm start" Enter
Wait@90s
Sleep 3s
