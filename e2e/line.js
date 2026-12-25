import net from 'node:net';

/**
 * A way to the server that can really be cut: `context.setOffline` stops the page in Firefox, but not its service
 * worker, which goes on reaching the server. While it's cut, a connection is dropped at once: on Windows a closed port
 * is refused only after seconds.
 */
export async function openLine(baseURL, port) {
  const { hostname, port: serverPort } = new URL(baseURL);
  const open = new Set();
  let isCut = false;
  let isSilent = false; // a computer that is asleep: the connection opens, and nothing comes back
  const join = (from, to) => {
    open.add(from);
    from.on('error', () => {});
    from.on('close', () => {
      open.delete(from);
      to.destroy();
    });
    from.pipe(to);
  };
  const line = net.createServer((browser) => {
    if (isCut) return browser.destroy();
    if (isSilent) {
      open.add(browser);
      return browser.on('error', () => {});
    }
    const server = net.connect(Number(serverPort), hostname);
    join(browser, server);
    join(server, browser);
  });
  await new Promise((resolve) => line.listen(port, '127.0.0.1', resolve));
  const cut = () => {
    isCut = true;
    open.forEach((socket) => socket.destroy());
  };
  return {
    url: `http://127.0.0.1:${port}`,
    cut,
    fallSilent: () => {
      isSilent = true;
      open.forEach((socket) => socket.destroy());
    },
    restore: () => {
      isCut = false;
      isSilent = false;
      open.forEach((socket) => socket.destroy());
    },
    close: () => {
      cut();
      line.close();
    },
  };
}
