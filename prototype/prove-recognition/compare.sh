# PROTOTYPE, throwaway. The kept version and the corrected one, on harder pictures.   sh compare.sh <every> <series...> -- <change...>
every=$1; shift; s=""; while [ "$1" != "--" ]; do s="$s $1"; shift; done; shift; c=""; for x in "$@"; do c="$c --change $x"; done
node read.mjs now $s --every $every $c >/dev/null
[ -n "$BEFORE" ] && CODE=../../../../../private/issue-15-points/prototype node read.mjs before $s --every $every $c >/dev/null
for x in "$@"; do [ -n "$BEFORE" ] && SHORT=1 node judge.mjs "before@$x" $s; SHORT=1 node judge.mjs "now@$x" $s; done
