const fs = require("fs");
const path = require("path");
const { PublicClientApplication } = require("@azure/msal-node");

const CACHE_PATH = path.join(__dirname, ".token-cache.json");

const tenantId = process.env.TENANT_ID || "common";
const clientId = process.env.CLIENT_ID || "";
const scopes = (process.env.SCOPES || "User.Read,Mail.Read,Calendars.Read")
  .split(",")
  .map((scope) => scope.trim())
  .filter(Boolean);

let pca;

function createCachePlugin() {
  return {
    beforeCacheAccess: async (cacheContext) => {
      if (fs.existsSync(CACHE_PATH)) {
        const data = fs.readFileSync(CACHE_PATH, "utf8");
        cacheContext.tokenCache.deserialize(data);
      }
    },
    afterCacheAccess: async (cacheContext) => {
      if (cacheContext.cacheHasChanged) {
        fs.writeFileSync(CACHE_PATH, cacheContext.tokenCache.serialize(), "utf8");
      }
    }
  };
}

function getClient() {
  if (!clientId) {
    throw new Error("Missing CLIENT_ID. Update connector/.env or environment variables.");
  }

  if (!pca) {
    pca = new PublicClientApplication({
      auth: {
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId}`
      },
      cache: {
        cachePlugin: createCachePlugin()
      }
    });
  }

  return pca;
}

async function connectInteractive() {
  const client = getClient();

  const result = await client.acquireTokenByDeviceCode({
    scopes,
    deviceCodeCallback: (response) => {
      console.log(response.message);
    }
  });

  return {
    account: result.account,
    expiresOn: result.expiresOn
  };
}

async function getAccessToken(interactive) {
  const client = getClient();
  const accounts = await client.getTokenCache().getAllAccounts();

  if (!accounts.length) {
    if (!interactive) {
      return null;
    }
    const result = await client.acquireTokenByDeviceCode({
      scopes,
      deviceCodeCallback: (response) => {
        console.log(response.message);
      }
    });
    return result.accessToken;
  }

  try {
    const result = await client.acquireTokenSilent({
      account: accounts[0],
      scopes
    });
    return result.accessToken;
  } catch (error) {
    if (!interactive) {
      return null;
    }
    const result = await client.acquireTokenByDeviceCode({
      scopes,
      deviceCodeCallback: (response) => {
        console.log(response.message);
      }
    });
    return result.accessToken;
  }
}

async function isConnected() {
  try {
    const token = await getAccessToken(false);
    return Boolean(token);
  } catch (error) {
    return false;
  }
}

function disconnect() {
  if (fs.existsSync(CACHE_PATH)) {
    fs.unlinkSync(CACHE_PATH);
  }
}

module.exports = {
  connectInteractive,
  getAccessToken,
  isConnected,
  disconnect
};
