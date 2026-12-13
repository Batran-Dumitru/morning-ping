# Records docs/demo.mp4 + docs/demo.gif: vhs docs/demo.tape (from the repo root). Posts one real digest to Discord.
# Then step 3b of the demo-video skill appends docs/screenshot.png.
Output docs/demo.mp4
Output docs/demo.gif
Set Shell bash
Set FontSize 18
Set WindowBar Rings
Set Width 1280
Set Height 720
Set Padding 20
Set TypingSpeed 25ms
Set Theme "GruvboxDark"

Hide
Type "export PS1='$ ' && clear" Enter
Show

Type "# morning-ping: a daily Discord digest. The Gemini key and the webhook URL live in a 1Claw vault" Enter
Type "cut -d= -f1 .env | grep -v '#'   # .env holds only names: the agent key, vault id, my GitHub user" Enter Sleep 3s
Type "# no Gemini key, no webhook: it reads both from 1Claw right before using them" Enter
Type "npm start" Enter
Wait@90s
Sleep 3s
