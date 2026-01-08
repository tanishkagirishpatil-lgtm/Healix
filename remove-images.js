// remove-images.js
// Hides <img> elements and removes background images that reference URLs
// Runs on DOMContentLoaded to avoid removing gradients defined via CSS

(function() {
    function removeImages() {
        try {
            // Hide all <img> elements EXCEPT the Healix logo
            document.querySelectorAll('img').forEach(img => {
                // Exempt logo images from hiding
                if (!img.classList.contains('logo-image') && !img.src.includes('healix-logo')) {
                    img.style.display = 'none';
                    img.style.visibility = 'hidden';
                }
            });

            // Remove background-image when it references an external URL (not gradients)
            document.querySelectorAll('*').forEach(el => {
                try {
                    const cs = window.getComputedStyle(el);
                    const bg = cs.backgroundImage;
                    if (bg && bg !== 'none' && bg.indexOf('url(') !== -1) {
                        el.style.backgroundImage = 'none';
                    }
                } catch (err) {
                    // ignore access errors
                }
            });
        } catch (err) {
            console.error('remove-images error:', err);
        }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', removeImages);
    } else {
        removeImages();
    }
})();
