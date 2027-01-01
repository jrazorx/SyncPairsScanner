# PROTOTYPE, throwaway. ADB="<adb> -s <serial>" names the phone. Opens the timing page on the phone plugged in by USB, one technique after the other. bash phone.sh points small ...
A="${ADB:-adb}"; R="$(dirname "$(git rev-parse --path-format=absolute --git-common-dir)")/private/issue-17/phone/reports.jsonl"; touch "$R"
$A reverse tcp:5177 tcp:5177 >/dev/null; $A shell input keyevent KEYCODE_WAKEUP; $A shell wm dismiss-keyguard
for w in "$@"; do n=$(wc -l < $R); $A shell "am start -a android.intent.action.VIEW -p com.android.chrome --es com.android.browser.application_id sync.pairs.prototype -d 'http://localhost:5177/?which=$w'" > /dev/null
  for i in $(seq 1 75); do [ $(wc -l < $R) -gt $n ] && break; sleep 1; done; [ $(wc -l < $R) -gt $n ] && tail -1 $R | sed 's/"browser":"[^"]*",//' || echo "$w: no answer"; done
$A reverse --remove tcp:5177; $A shell input keyevent KEYCODE_SLEEP
