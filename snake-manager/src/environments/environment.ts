// This file can be replaced during build by using the `fileReplacements` array.
// `ng build --prod` replaces `environment.ts` with `environment.prod.ts`.
// The list of file replacements can be found in `angular.json`.

export const environment = {
  production: false,
  // Served by the game's dev server through the /play proxy.
  engineUrl: '/play/src/motor/index.js',
  baseUrl: "http://localhost:3000", 
  oauth_domain : "dev-a7qrfvf5.au.auth0.com",
  oauth_client_id :"Pft7PtZHHkjiayZE2W1mw13jcvrOfPn9",//"1vDkx7VGRzS513QJCbNnfOcMljiSQHPu",
  oauth_audience: "https://snake-development-api-endpoint", //"https://snake-test-api-endpoint",
 // baseUrl:'http://ec2-3-24-178-231.ap-southeast-2.compute.amazonaws.com:8080'
 //baseUrl: 'https://www.the-snake-api-test.xyz'
};





/*
 * For easier debugging in development mode, you can import the following file
 * to ignore zone related error stack frames such as `zone.run`, `zoneDelegate.invokeTask`.
 *
 * This import should be commented out in production mode because it will have a negative impact
 * on performance if an error is thrown.
 */
// import 'zone.js/dist/zone-error';  // Included with Angular CLI.
