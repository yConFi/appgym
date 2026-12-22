/** Spanish message for a failed sign-in, from the error supabase-js returns. */
export function loginErrorMessage(error: { status?: number; code?: string }): string {
  switch (error.status) {
    // auth-js reports a request that got no answer as status 0.
    case 0:
      return "No hay conexión. Comprueba la red y vuelve a probar.";
    // Every 400 reads the same, so none of them tells whether the account exists.
    case 400:
      return "El correo o la contraseña no son correctos.";
    case 429:
      return "Demasiados intentos. Espera unos minutos y vuelve a probar.";
    default:
      return "No se ha podido entrar. Vuelve a probar en un momento.";
  }
}
