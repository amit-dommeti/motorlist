// U.S. estimates as of Dec 24, 2026. Keep the original and used price bases separate.
// Year, make, model, configuration, price, vehicle, comfort & finish, brand estimate.
const original = [
  [2026,"Toyota","RAV4 AWD","Hybrid XSE · JBL",41920,38500,3420,0],
  [2026,"Toyota","RAV4 AWD","Hybrid Limited",43300,39000,4300,0],
  [2026,"Toyota","RAV4 AWD","Plug-in XSE · JBL",47820,44400,3420,0],
  [2026,"Toyota","RAV4 AWD","Plug-in XSE · JBL, roof, weather & driver assist",50065,45945,4120,0],
  [2025,"Toyota","Crown Signia","Limited · Advanced Technology",49855,45455,4400,0],
  [2024,"Toyota","Venza","Limited",43215,37270,5945,0],
  [2024,"Honda","CR-V","Hybrid Sport Touring",40200,36700,3500,0],
  [2026,"Subaru","Forester","Touring Hybrid",41545,36730,4815,0],
  [2026,"Mazda","CX-5","Premium Plus · Gas",38990,33990,5000,0],
  [2027,"Mazda","CX-5","Premium Plus · Gas",39440,34190,5250,0],
  [2025,"Mazda","CX-50","Hybrid Premium Plus",40250,35370,4880,0],
  [2026,"Mazda","CX-50","Hybrid Premium Plus",40150,36150,4000,0],
  [2027,"Mazda","CX-50","Hybrid Premium Plus",41400,36800,4600,0],
  [2025,"Mazda","CX-70","Plug-in Premium Plus",57450,51445,6005,0],
  [2026,"Mazda","CX-70","Plug-in SC Plus",47450,45200,2250,0],
  [2025,"Mazda","CX-90","Plug-in Premium Plus",57950,51445,6505,0],
  [2026,"Mazda","CX-90","Plug-in Premium Plus",58700,52195,6505,0],
  [2024,"Lexus","NX 250","Premium FWD",42105,31800,6305,4000],
  [2024,"Lexus","NX 350h","Premium",45705,36350,5855,3500],
  [2024,"Lexus","NX 350h","Luxury · Mark Levinson, pano & 360°",51385,37320,10565,3500],
  [2024,"Lexus","NX 450h+","Luxury · base equipment",57505,44960,9045,3500],
  [2025,"Lexus","NX 350h","Luxury · Mark Levinson, pano & 360°",53810,38000,11810,4000],
  [2025,"Lexus","NX 450h+","Luxury · Mark Levinson, pano & 360°",63560,47750,11810,4000],
  [2026,"Lexus","NX 350h","Premium AWD",47650,38000,5650,4000],
  [2026,"Lexus","NX 350h","Luxury · Mark Levinson, pano & 360°",54110,39000,11110,4000],
  [2026,"Lexus","NX 450h+","Luxury · Mark Levinson, pano & 360°",64060,48950,11110,4000],
  [2024,"Lexus","RX 350","Premium+ FWD",52600,41500,7100,4000],
  [2024,"Lexus","RX 350h","Premium",52600,43150,5450,4000],
  [2024,"Lexus","RX 350h","Luxury · Mark Levinson, pano & 360°",62160,45420,12740,4000],
  [2024,"Lexus","RX 450h+","Luxury · base equipment",68730,53150,11580,4000],
  [2025,"Lexus","RX 350h","Luxury · Mark Levinson, pano & 360°",64500,46510,13990,4000],
  [2025,"Lexus","RX 450h+","Luxury · Mark Levinson, pano & 360°",73840,55850,13990,4000],
  [2026,"Lexus","RX 350h","Luxury · Mark Levinson, pano & 360°",66825,47520,15305,4000],
  [2026,"Lexus","RX 450h+","Luxury · Mark Levinson, pano & 360°",74440,55135,15305,4000],
  [2026,"Lexus","RZ 350e","18″ wheels",46000,37900,4100,4000],
  [2026,"Lexus","RZ 350e","Premium",48200,38700,5500,4000],
  [2026,"Lincoln","Nautilus","Reserve Hybrid",66595,48800,12795,5000],
  [2025,"Genesis","GV80 2.5T","Advanced",65600,47600,12000,6000],
  [2025,"Genesis","GV80 2.5T","Prestige",70450,49500,14950,6000],
  [2025.5,"Volvo","XC90 T8","Ultra · 7 seats",80200,59000,13200,8000],
  [2025,"BMW","X3 30","xDrive · Premium, driver assist & audio",55475,42100,8375,5000],
]

const used = [
  [2024,"Lexus","NX 250","Premium",35700,29800,4400,1500],
  [2024,"Lexus","NX 350h","Premium",40800,33600,4700,2500],
  [2024,"Lexus","NX 350h","Luxury",47900,33600,11800,2500],
  [2024,"Lexus","NX 450h+","Luxury",44300,40200,1600,2500],
  [2024,"Lexus","RX 350","Premium+",45700,34400,7300,4000],
  [2024,"Lexus","RX 350h","Premium+",48300,38300,7500,2500],
  [2024,"Lexus","RX 350h","Luxury",52400,38300,11600,2500],
  [2024,"Lexus","RX 450h+","Luxury",51500,42000,7000,2500],
  [2021,"Lexus","NX 300h","",27500,26500,500,500],
  [2022,"Lexus","RX 350","",34700,28900,2800,3000],
  [2022,"Lexus","RX 450h","Hybrid",36900,32300,2100,2500],
  [2023,"Lexus","NX 350h","Luxury",41300,31900,6400,3000],
  [2023,"Lexus","RX 350h","Luxury",47100,34100,12000,1000],
  [2024,"Lexus","RZ 300e","Premium FWD",30900,24400,3500,3000],
  [2024,"Lexus","RZ 450e","Premium AWD",35600,27900,4700,3000],
]

function breakdown([year, make, model, trim, price, vehicle, comfort, brand]) {
  const luxury = comfort + brand
  return { year, make, model, trim, price, vehicle, comfort, brand, luxury, share: luxury / price }
}

export const estimates = {
  original: original.map(breakdown),
  used: used.map(breakdown)
}
