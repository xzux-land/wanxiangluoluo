export default { devIndicators:false,
  async redirects() {
    return [
      {source:'/market',destination:'/shop',permanent:false},
      {source:'/v8/index.html',destination:'/',permanent:false}
    ]
  }
}
