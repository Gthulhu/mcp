// A lightweight axios mock that supports axios.create and interceptors used by our client
const sanitizeMatchers = (value) => {
  const isMatcher = (v) => v && typeof v === 'object' && typeof v.asymmetricMatch === 'function';

  if (isMatcher(value)) {
    // Replace known string-based matchers with a valid ISO string
    return '2025-09-23T10:30:00.000Z';
  }
  if (Array.isArray(value)) {
    return value.map(sanitizeMatchers);
  }
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value)) {
      out[k] = sanitizeMatchers(value[k]);
    }
    return out;
  }
  return value;
};

const createAxiosInstance = () => {
  const instance = {
    defaults: { baseURL: '', timeout: 0, headers: {} },
    interceptors: {
      request: { use: jest.fn((fulfilled, rejected) => ({ fulfilled, rejected })) },
      response: { use: jest.fn((fulfilled, rejected) => ({ fulfilled, rejected })) },
    },
    request: jest.fn((config) => {
      const method = (config && config.method ? String(config.method) : 'GET').toUpperCase();
      const url = (config && config.url) || '';

      // Happy-path defaults for our client
      if (method === 'GET' && url === '/api/v1/scheduling/strategies') {
        return Promise.resolve({ status: 200, data: { strategies: [] } });
      }
      if (method === 'GET' && url === '/health') {
        return Promise.resolve({ status: 200, data: { status: 'ok', timestamp: '2025-09-23T10:30:00.000Z' } });
      }
      if (method === 'POST' && url === '/api/v1/scheduling/strategies') {
        return Promise.resolve({
          status: 200,
          data: { success: true, message: 'ok', timestamp: '2025-09-23T10:30:00.000Z', strategies: [] },
        });
      }

      // Default behavior: reject to exercise error paths unless test overrides
      const error = new Error('Network error');
      error.code = 'ECONNREFUSED';
      return Promise.reject(error);
    }),
    get: jest.fn((url, config) => Promise.reject({ response: { status: 405, data: { success: false, error: 'Only POST method is allowed' } } })),
    post: jest.fn((url, data, config) => Promise.resolve({ status: 200, data: {} })),
  };

  // Patch mockResolvedValue to sanitize asymmetric matchers in provided value
  const wrapResolvedValue = (fn) => {
    const orig = fn.mockResolvedValue.bind(fn);
    fn.mockResolvedValue = (val) => orig(sanitizeMatchers(val));
    return fn;
  };
  wrapResolvedValue(instance.post);
  wrapResolvedValue(instance.get);
  return instance;
};

const axios = createAxiosInstance();

axios.create = jest.fn((config = {}) => {
  const inst = createAxiosInstance();
  // apply provided defaults
  inst.defaults = { ...inst.defaults, ...config, headers: { ...(inst.defaults.headers || {}), ...(config.headers || {}) } };
  // Ensure instance post respects sanitize on mockResolvedValue
  const origPostResolved = inst.post.mockResolvedValue.bind(inst.post);
  inst.post.mockResolvedValue = (val) => origPostResolved(sanitizeMatchers(val));
  return inst;
});

module.exports = axios;