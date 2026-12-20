#pragma once
// Only internet networks participate in fallback. The ELM327 is independent.
template<class Connect>
bool connectInternet(bool primary, bool backup, Connect connect) {
  return (primary && connect(false)) || (backup && connect(true));
}
