function hasValidProvince(number) {
  const province = Number(number.slice(0, 2));
  return (province >= 1 && province <= 24) || province === 30;
}

function onlyDigits(value, length) {
  return typeof value === 'string'
    && value.length === length
    && /^\d+$/.test(value);
}

function calculateModulo10Digit(digits) {
  const coefficients = [2, 1, 2, 1, 2, 1, 2, 1, 2];
  const sum = coefficients.reduce((total, coefficient, index) => {
    const product = Number(digits[index]) * coefficient;
    return total + (product >= 10 ? product - 9 : product);
  }, 0);

  return (10 - (sum % 10)) % 10;
}

function calculateModulo11Digit(digits, coefficients) {
  const sum = coefficients.reduce((total, coefficient, index) => (
    total + Number(digits[index]) * coefficient
  ), 0);
  const remainder = sum % 11;
  const digit = 11 - remainder;

  if (digit === 11) return 0;
  if (digit === 10) return -1;
  return digit;
}

function validarCedula(number) {
  if (!onlyDigits(number, 10)) return false;
  if (!hasValidProvince(number)) return false;
  if (Number(number[2]) > 5) return false;

  return calculateModulo10Digit(number.slice(0, 9)) === Number(number[9]);
}

function hasValidEstablishment(ruc) {
  return Number(ruc.slice(10, 13)) >= 1;
}

function validarRuc(number) {
  if (!onlyDigits(number, 13)) return false;
  if (!hasValidProvince(number)) return false;
  if (!hasValidEstablishment(number)) return false;

  const thirdDigit = Number(number[2]);

  if (thirdDigit < 6) {
    return validarCedula(number.slice(0, 10));
  }

  if (thirdDigit === 6) {
    const verifier = calculateModulo11Digit(
      number.slice(0, 8),
      [3, 2, 7, 6, 5, 4, 3, 2]
    );
    return verifier === Number(number[8]);
  }

  if (thirdDigit === 9) {
    const verifier = calculateModulo11Digit(
      number.slice(0, 9),
      [4, 3, 2, 7, 6, 5, 4, 3, 2]
    );
    return verifier === Number(number[9]);
  }

  return false;
}

function isValidIdentification(number) {
  return validarCedula(number) || validarRuc(number);
}

module.exports = {
  validarCedula,
  validarRuc,
  isValidIdentification,
};
