// Synthetic evidence for the individual fixture VIN supplied by each test.
export const proof = (vin,checkedAt) => ({
  vin,provider:'AutoCheck',checkedAt,cleanTitle:true,noAccidents:true,noDamage:true,
  url:'https://www.autocheck.com/report/'+vin,
})
