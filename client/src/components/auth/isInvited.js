/** Whether the sign-in page was reached from an invitation's link (/couple?code=…), where it leads back to. */
export const isInvited = ({ state }) =>
  state?.from?.pathname === '/couple' && new URLSearchParams(state.from.search).has('code');
