const screen = document.querySelector('#calculator-screen');
const expression = document.querySelector('#calculator-expression');
const keypad = document.querySelector('.buttons-grid');
const operatorButtons = keypad.querySelectorAll('.operator');
const display = document.querySelector('.display');
const answer = document.querySelector('.answer');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const maxInputDigits = 15;

const operators = new Map([
    ['+', { symbol: '+', compute: (left, right) => left + right }],
    ['-', { symbol: '−', compute: (left, right) => left - right }],
    ['*', { symbol: '×', compute: (left, right) => left * right }],
    ['/', { symbol: '÷', compute: (left, right) => left / right }],
]);

const keyboardAliases = new Map([
    [',', '.'],
    ['Enter', '='],
    ['Backspace', 'delete'],
    ['Delete', 'clear'],
    ['Escape', 'clear'],
]);

let input;
let leftOperand;
let pendingOperator;
let waitingForOperand;
let showingResult;
let lastCalculation;
let error;

function reset() {
    input = '0';
    leftOperand = null;
    pendingOperator = null;
    waitingForOperand = false;
    showingResult = false;
    lastCalculation = null;
    error = '';
}

function displayNumber(value) {
    return value.replace('.', ',').replace('-', '−');
}

function render() {
    let formula = '';
    if (pendingOperator) {
        formula = `${displayNumber(leftOperand)} ${operators.get(pendingOperator).symbol}`;
    } else if (lastCalculation) {
        const { left, operator, right } = lastCalculation;
        formula = `${displayNumber(left)} ${operators.get(operator).symbol} ${displayNumber(right)} =`;
    }

    expression.textContent = formula;
    screen.textContent = error || displayNumber(input);

    for (const button of operatorButtons) {
        button.setAttribute('aria-pressed', String(button.dataset.key === pendingOperator && waitingForOperand));
    }
}

function startEntry() {
    if (error || showingResult) reset();
    if (waitingForOperand) {
        input = '0';
        waitingForOperand = false;
    }
}

function appendValue(value) {
    startEntry();

    if (value === '.') {
        if (!input.includes('.') && entryDigitCount() < maxInputDigits) input += '.';
        return;
    }

    if (input === '0' || input === '-0') {
        input = input.slice(0, -1) + value;
    } else if (entryDigitCount() < maxInputDigits) {
        input += value;
    }
}

function entryDigitCount() {
    return input.replace(/[-.]/g, '').replace(/^0/, '').length;
}

function deleteDigit() {
    if (error) {
        reset();
        return;
    }
    if (waitingForOperand) return;

    showingResult = false;
    lastCalculation = null;
    const shortened = input.includes('e') ? '' : input.slice(0, -1);
    input = shortened === '' || shortened === '-' ? '0' : shortened;
}

function toggleSign() {
    if (error) reset();
    if (waitingForOperand) startEntry();

    lastCalculation = null;
    input = input.startsWith('-') ? input.slice(1) : `-${input}`;
}

function evaluate(left, operator, right) {
    const rightValue = Number(right);
    const result = operators.get(operator).compute(Number(left), rightValue);

    pendingOperator = null;
    leftOperand = null;
    waitingForOperand = false;
    lastCalculation = { left, operator, right };

    if (!Number.isFinite(result)) {
        error = operator === '/' && rightValue === 0
            ? 'Деление на ноль'
            : 'Число вне диапазона';
        return false;
    }

    // Убираем типичные артефакты двоичной арифметики, например 0,1 + 0,2.
    const rounded = Number(result.toPrecision(15));
    input = String(Number.isFinite(rounded) ? rounded : result);
    showingResult = true;
    return true;
}

function setOperator(operator) {
    if (error) return false;
    let calculated = false;
    if (pendingOperator && !waitingForOperand) {
        calculated = evaluate(leftOperand, pendingOperator, input);
        if (!calculated) return false;
    }

    leftOperand = input;
    pendingOperator = operator;
    waitingForOperand = true;
    showingResult = false;
    lastCalculation = null;
    return calculated;
}

function equals() {
    if (error || waitingForOperand) return false;
    if (pendingOperator) {
        return evaluate(leftOperand, pendingOperator, input);
    }
    if (lastCalculation) {
        return evaluate(input, lastCalculation.operator, lastCalculation.right);
    }
    return false;
}

function updateAnimation(calculated) {
    display.classList.add('is-interacting');
    answer.classList.remove('is-delivering');
    if (calculated && !reducedMotion.matches) {
        // Перезапускаем доставку даже при нескольких быстрых нажатиях на «=».
        void answer.offsetWidth;
        answer.classList.add('is-delivering');
    }
}

function handleKey(key) {
    let calculated = false;
    if (/^[0-9.]$/.test(key)) {
        appendValue(key);
    } else if (operators.has(key)) {
        calculated = setOperator(key);
    } else if (key === '=') {
        calculated = equals();
    } else if (key === 'delete') {
        deleteDigit();
    } else if (key === 'sign') {
        toggleSign();
    } else if (key === 'clear') {
        reset();
    } else {
        return false;
    }

    render();
    updateAnimation(calculated);
    return true;
}

keypad.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-key]');
    if (button) handleKey(button.dataset.key);
});

document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
    const key = keyboardAliases.get(event.key) ?? event.key;
    if (handleKey(key)) event.preventDefault();
});

reset();
render();
