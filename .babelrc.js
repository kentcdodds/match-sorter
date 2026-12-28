const config = require('kcd-scripts/babel')()

// kcd-scripts always adds @babel/plugin-transform-runtime, which needs
// @babel/runtime as a dependency. Without the plugin, Babel puts the helpers
// it needs (none at the moment) in the bundle.
module.exports = {
  ...config,
  plugins: config.plugins.filter(plugin => {
    const [name] = [].concat(plugin)
    return !name.includes('plugin-transform-runtime')
  }),
}
