#include "../firmware/obd_logger/internet.h"
#include <cassert>
int main() {
  for (int mask=0; mask<16; ++mask) {
    bool p=mask&1,b=mask&2,ok1=mask&4,ok2=mask&8;
    int calls=0;
    bool ok=connectInternet(p,b,[&](bool second){
      calls=calls*10+(second?2:1);
      return second?ok2:ok1;
    });
    assert(ok==((p&&ok1)||(b&&ok2)));
    assert(calls==(p?(ok1||!b?1:12):(b?2:0)));
  }
}
