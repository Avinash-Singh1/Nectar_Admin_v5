
export default {
  bootstrap: () => import('./main.server.mjs').then(m => m.default),
  inlineCriticalCss: true,
  baseHref: '/',
  locale: undefined,
  routes: [{"route":"/doctor/**","renderMode":1},{"route":"/hospital/**","renderMode":1},{"route":"/auth/**","renderMode":1},{"route":"/profile/**","renderMode":1},{"route":"/register/**","renderMode":1},{"route":"/appointment-booking","renderMode":1},{"route":"/cancel-booking","renderMode":1},{"route":"/confirm-booking","renderMode":1},{"route":"/reschedule-booking","renderMode":1},{"route":"/appointment-completed","renderMode":1},{"route":"/**","renderMode":0}],
  entryPointToBrowserMapping: {
  "src/app/modules/patient/pages/hospitalslist/clinics-list/clinics-list.module.ts": [
    "chunk-RGNN2R54.js",
    "chunk-OZQSYOAN.js",
    "chunk-LRH5YR2S.js",
    "chunk-GKZ275LP.js",
    "chunk-Q4OQPBLW.js",
    "chunk-4NPQQH6R.js",
    "chunk-T24M2OTU.js",
    "chunk-HRJE5OOP.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/pages/hospitalslist/hospital-list-city-locality/hospital-list.module.ts": [
    "chunk-FMANO6NS.js",
    "chunk-OZQSYOAN.js",
    "chunk-LRH5YR2S.js",
    "chunk-GKZ275LP.js",
    "chunk-Q4OQPBLW.js",
    "chunk-4NPQQH6R.js",
    "chunk-T24M2OTU.js",
    "chunk-HRJE5OOP.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/pages/hospitalslist/clinic-list-city-locality/hospital-list.module.ts": [
    "chunk-QZEUZLPJ.js",
    "chunk-OZQSYOAN.js",
    "chunk-LRH5YR2S.js",
    "chunk-GKZ275LP.js",
    "chunk-Q4OQPBLW.js",
    "chunk-4NPQQH6R.js",
    "chunk-T24M2OTU.js",
    "chunk-HRJE5OOP.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/pages/surgeries/surgeries.module.ts": [
    "chunk-IXUH4BIH.js",
    "chunk-WEL52KKD.js",
    "chunk-4NPQQH6R.js",
    "chunk-KCSPBP5L.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/service-search-result/doctor-search-result.module.ts": [
    "chunk-OXZWLTZP.js",
    "chunk-T24M2OTU.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/pages/hospitalslist/healthcare-finder-component/healthcare-finder.module.ts": [
    "chunk-YUSYS7X5.js",
    "chunk-LRH5YR2S.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/patient.module.ts": [
    "chunk-WTGUUDGM.js",
    "chunk-2BT5IYH2.js",
    "chunk-W5AQ7RZJ.js",
    "chunk-WEL52KKD.js",
    "chunk-NNJHNXZ7.js",
    "chunk-LRH5YR2S.js",
    "chunk-GKZ275LP.js",
    "chunk-Q4OQPBLW.js",
    "chunk-4NPQQH6R.js",
    "chunk-T24M2OTU.js",
    "chunk-NPN4ZAQZ.js",
    "chunk-LMXG46UI.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/doctor-search-result/doctor-search-result.module.ts": [
    "chunk-FOQ62ZM6.js",
    "chunk-Q4OQPBLW.js",
    "chunk-4NPQQH6R.js",
    "chunk-T24M2OTU.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/pages/pages.module.ts": [
    "chunk-7ZKC3VFA.js",
    "chunk-2BT5IYH2.js",
    "chunk-Q4OQPBLW.js",
    "chunk-4NPQQH6R.js",
    "chunk-T24M2OTU.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/about-us/about-us.module.ts": [
    "chunk-7GCKVRXV.js",
    "chunk-W5AQ7RZJ.js",
    "chunk-WEL52KKD.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/search-results/search-results.module.ts": [
    "chunk-P5HL22WR.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/hospital-list/hospital-list.module.ts": [
    "chunk-GK6ZIH6F.js",
    "chunk-OZQSYOAN.js",
    "chunk-GKZ275LP.js",
    "chunk-Q4OQPBLW.js",
    "chunk-4NPQQH6R.js",
    "chunk-T24M2OTU.js",
    "chunk-HRJE5OOP.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/pages/hospitals/hospitals.module.ts": [
    "chunk-WELT7HJV.js",
    "chunk-NNJHNXZ7.js",
    "chunk-LRH5YR2S.js",
    "chunk-GKZ275LP.js",
    "chunk-Q4OQPBLW.js",
    "chunk-4NPQQH6R.js",
    "chunk-T24M2OTU.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/medicines/my-upchar.module.ts": [
    "chunk-MCESLSTG.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/patient/pages/hospitalslist/hospital-list/hospital-list.module.ts": [
    "chunk-IP5PXK2F.js",
    "chunk-OZQSYOAN.js",
    "chunk-LRH5YR2S.js",
    "chunk-GKZ275LP.js",
    "chunk-Q4OQPBLW.js",
    "chunk-4NPQQH6R.js",
    "chunk-T24M2OTU.js",
    "chunk-HRJE5OOP.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/hospital/hosptial-settings/hosptial-settings.module.ts": [
    "chunk-4YQTGAVF.js",
    "chunk-IEW2LP7R.js",
    "chunk-4SB2DWXW.js",
    "chunk-6R7NMU47.js",
    "chunk-FIXKTB2L.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/hospital/hospital.module.ts": [
    "chunk-HTVTQLCX.js",
    "chunk-HRJE5OOP.js",
    "chunk-CNC34G2C.js",
    "chunk-BGSG7QCY.js",
    "chunk-IEW2LP7R.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "node_modules/swiper/swiper-element-bundle.mjs": [
    "chunk-RAKXC3G3.js"
  ],
  "src/app/modules/patient/profile-doctor/profile-doctor.module.ts": [
    "chunk-WVSELBLZ.js",
    "chunk-NPN4ZAQZ.js",
    "chunk-LMS2DR3M.js",
    "chunk-FIXKTB2L.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/auth/auth.module.ts": [
    "chunk-TWRCCXIR.js",
    "chunk-KCSPBP5L.js",
    "chunk-LMS2DR3M.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/registration-process/doctor/doctor.module.ts": [
    "chunk-LX4WCBTN.js",
    "chunk-4SB2DWXW.js",
    "chunk-6R7NMU47.js",
    "chunk-FIXKTB2L.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/registration-process/hospital/hospital.module.ts": [
    "chunk-NRFDDOK7.js",
    "chunk-4SB2DWXW.js",
    "chunk-6R7NMU47.js",
    "chunk-FIXKTB2L.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/registration-process/registration-process.module.ts": [
    "chunk-NX4JWARL.js",
    "chunk-LMXG46UI.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-settings/doctor-settings.module.ts": [
    "chunk-YGAEGIWS.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor.module.ts": [
    "chunk-4CZSNA37.js",
    "chunk-HRJE5OOP.js",
    "chunk-QAS5IDUB.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/hospital/hospital-dashboard/hospital-dashboard.module.ts": [
    "chunk-PNH55TX2.js",
    "chunk-ENW5OQ6T.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/hospital/hospital-calendar/hospital-calendar.module.ts": [
    "chunk-BWW65IVQ.js",
    "chunk-6R7NMU47.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/hospital/hospital-patient/hospital-patient.module.ts": [
    "chunk-4I6A62O5.js",
    "chunk-ENW5OQ6T.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/hospital/hospital-doctor/hospital-doctor.module.ts": [
    "chunk-BVBS4EON.js",
    "chunk-CNC34G2C.js",
    "chunk-ENW5OQ6T.js",
    "chunk-4SB2DWXW.js",
    "chunk-FIXKTB2L.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/hospital/hospital-speciality/hospital-speciality.module.ts": [
    "chunk-OAQ4G4KS.js",
    "chunk-BGSG7QCY.js",
    "chunk-IEW2LP7R.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/hospital/hospital-procedure/hospital-procedure.module.ts": [
    "chunk-Y7ZECRUF.js",
    "chunk-BGSG7QCY.js",
    "chunk-IEW2LP7R.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-services/doctor-services.module.ts": [
    "chunk-MIBZCT3C.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-procedure/doctor-procedure.module.ts": [
    "chunk-27MDPY4K.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-videos/doctor-videos.module.ts": [
    "chunk-64J62GQ5.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-faqs/doctor-faqs.module.ts": [
    "chunk-USN5BMJB.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-profile/doctor-profile.module.ts": [
    "chunk-AU6WBKJX.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-reviews/doctor-reviews.module.ts": [
    "chunk-PYD745V7.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-settings/pages/profile/profile.module.ts": [
    "chunk-FVI7525B.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-settings/pages/establishment/establishment.module.ts": [
    "chunk-SUZBULTW.js",
    "chunk-QAS5IDUB.js",
    "chunk-4SB2DWXW.js",
    "chunk-6R7NMU47.js",
    "chunk-FIXKTB2L.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-dashboard/doctor-dashboard.module.ts": [
    "chunk-QN67IMHT.js",
    "chunk-ENW5OQ6T.js",
    "chunk-FIXKTB2L.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-calendar/doctor-calendar.module.ts": [
    "chunk-2N5HPYNX.js",
    "chunk-6R7NMU47.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-patients/doctor-patients.module.ts": [
    "chunk-Y3QW6XO6.js",
    "chunk-FIXKTB2L.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-medical-verifications/doctor-medical-verifications.module.ts": [
    "chunk-BAGNXLJ6.js",
    "chunk-FMNW2LT7.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-change-password/doctor-change-password.module.ts": [
    "chunk-ACBLPWZQ.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-delete-account/doctor-delete-account.module.ts": [
    "chunk-NYOLJM2Q.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ],
  "src/app/modules/doctor/doctor-establishment/doctor-establishment.module.ts": [
    "chunk-PRMNU3WT.js",
    "chunk-4SB2DWXW.js",
    "chunk-6R7NMU47.js",
    "chunk-FIXKTB2L.js",
    "chunk-FMNW2LT7.js",
    "chunk-P576EGX3.js",
    "chunk-5WWCFRND.js",
    "chunk-7XCBC5PQ.js",
    "chunk-2YBUR55H.js"
  ]
},
  assets: {
    'index.csr.html': {size: 68832, hash: 'b96fcdca861fbb4162aeb4cf887379855676b02a01a61869245c6077b165a4f7', text: () => import('./assets-chunks/index_csr_html.mjs').then(m => m.default)},
    'index.server.html': {size: 6971, hash: '66a787b1c6409561f13029de368aadf4ecb9abf8b493d5d0680507e12b49e732', text: () => import('./assets-chunks/index_server_html.mjs').then(m => m.default)},
    'styles-6256HCT5.css': {size: 62777, hash: 'PgUniKaULLU', text: () => import('./assets-chunks/styles-6256HCT5_css.mjs').then(m => m.default)},
    'lazy-styles-IBHTOTBA.css': {size: 344577, hash: 'UGl5nLvubNM', text: () => import('./assets-chunks/lazy-styles-IBHTOTBA_css.mjs').then(m => m.default)}
  },
};
