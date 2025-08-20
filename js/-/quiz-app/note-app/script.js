const canvas = document.getElementById('note-canvas');
const ctx = canvas.getContext('2d');
ctx.strokeStyle = 'black'; // Set initial pen color
ctx.lineWidth = 5;
ctx.lineCap = 'round';

let drawing = false;

canvas.addEventListener('mousedown', function(e) {
    drawing = true;
    ctx.beginPath();
    ctx.moveTo(e.offsetX, e.offsetY);
});

canvas.addEventListener('mouseup', function() {
    drawing = false;
});

canvas.addEventListener('mouseout', function() {
    drawing = false;
});

canvas.addEventListener('mousemove', function(e) {
    if (!drawing) return;
    ctx.lineTo(e.offsetX, e.offsetY);
    ctx.stroke();
});

const penButton = document.getElementById('pen-button');
const colorButton = document.getElementById('color-button');

let penColor = 'black';

penButton.addEventListener('click', function() {
    drawing = !drawing;
    console.log('Pen button clicked');
});

colorButton.addEventListener('click', function() {
    // Implement color selection logic here
    console.log('Color button clicked');
    const colorPalette = document.createElement('div');
    colorPalette.style.position = 'absolute';
    colorPalette.style.top = colorButton.offsetTop + colorButton.offsetHeight + 'px';
    colorPalette.style.left = colorButton.offsetLeft + 'px';
    colorPalette.style.border = '1px solid black';
    colorPalette.style.backgroundColor = 'white';
    colorPalette.innerHTML = `
        <div style="display: flex; flex-wrap: wrap; width: 100px;">
            <div style="width: 20px; height: 20px; background-color: black; cursor: pointer;"></div>
            <div style="width: 20px; height: 20px; background-color: red; cursor: pointer;"></div>
            <div style="width: 20px; height: 20px; background-color: green; cursor: pointer;"></div>
            <div style="width: 20px; height: 20px; background-color: blue; cursor: pointer;"></div>
        </div>
    `;
    document.body.appendChild(colorPalette);

    colorPalette.addEventListener('click', function(e) {
        if (e.target.style.backgroundColor) {
            penColor = e.target.style.backgroundColor;
            ctx.strokeStyle = penColor;
            document.body.removeChild(colorPalette);
        }
    });
});

// Prevent drawing when scrolling
canvas.addEventListener('touchstart', function(e) {
    drawing = true;
    ctx.beginPath();
    ctx.moveTo(e.touches[0].clientX - canvas.offsetLeft, e.touches[0].clientY - canvas.offsetTop);
});

canvas.addEventListener('touchmove', function(e) {
    if (!drawing) return;

    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.lineTo(e.touches[0].clientX - canvas.offsetLeft, e.touches[0].clientY - canvas.offsetTop);
    ctx.stroke();
    e.preventDefault(); // Prevent scrolling while drawing
});

canvas.addEventListener('touchend', function() {
    drawing = false;
});
