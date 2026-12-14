// Navbar Scroll Effect
const navbar = document.getElementById('navbar');
if (navbar) {
    window.addEventListener('scroll', () => {
        if (window.scrollY > 50) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    });
}

// Mobile Menu Toggle
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const mobileMenu = document.getElementById('mobileMenu');

if (mobileMenuBtn && mobileMenu) {
    mobileMenuBtn.addEventListener('click', () => {
        mobileMenu.classList.toggle('active');
        const icon = mobileMenuBtn.querySelector('i');
        if (mobileMenu.classList.contains('active')) {
            icon.classList.remove('fa-bars');
            icon.classList.add('fa-xmark');
        } else {
            icon.classList.remove('fa-xmark');
            icon.classList.add('fa-bars');
        }
    });
}

// Close mobile menu on link click
document.querySelectorAll('.mobile-menu a').forEach(link => {
    link.addEventListener('click', () => {
        if (mobileMenu && mobileMenuBtn) {
            mobileMenu.classList.remove('active');
            const icon = mobileMenuBtn.querySelector('i');
            if (icon) {
                icon.classList.remove('fa-xmark');
                icon.classList.add('fa-bars');
            }
        }
    });
});

// Modal Logic
const modal = document.getElementById('inquiryModal');

function openModal() {
    if (modal) modal.classList.add('active');
}

function closeModal() {
    if (modal) modal.classList.remove('active');
}

// Close modal on outside click
window.addEventListener('click', (e) => {
    if (e.target === modal) {
        closeModal();
    }
});

// Helicopter Animation Logic
const helicopter = document.getElementById('helicopter');
const routePath = document.querySelector('.route-path');
const routeActive = document.getElementById('routeActive');

if (helicopter && routePath && window.innerWidth > 768) {
    // Shrines are roughly at 10%, 36.6%, 63.3%, 90% of the viewBox width
    // The path is defined from x=100 to x=900
    // Total path length is roughly 850px.
    // Stops will be based on progression [0, 0.33, 0.66, 1] approximately along the path.
    
    let progress = 0;
    let currentStop = 0;
    const stops = [0, 0.33, 0.67, 1]; 
    const pauseDuration = 2000; // ms
    const moveDuration = 3000; // ms between stops
    
    let lastTime = 0;
    let isPaused = false;
    let pauseStartTime = 0;

    function animateHelicopter(timestamp) {
        if (!lastTime) lastTime = timestamp;
        const dt = timestamp - lastTime;
        lastTime = timestamp;

        if (isPaused) {
            if (timestamp - pauseStartTime > pauseDuration) {
                isPaused = false;
                
                // If we are at the last stop, instantly snap back to start
                if (currentStop >= stops.length - 1) {
                    progress = stops[0];
                    currentStop = 0;
                }
            }
        } else {
            // Move progress (strictly forward)
            const progressDelta = (dt / moveDuration) * (stops[1] - stops[0]);
            progress += progressDelta;

            // Check if we hit the next stop
            if (progress >= stops[currentStop + 1]) {
                progress = stops[currentStop + 1];
                currentStop++;
                isPaused = true;
                pauseStartTime = timestamp;
            }

            // Keep bounds
            progress = Math.max(0, Math.min(1, progress));

            // Update position along path
            try {
                const pathLength = routePath.getTotalLength();
                const point = routePath.getPointAtLength(progress * pathLength);
                
                // The viewBox is 1000px wide, so x=100 is 10%
                helicopter.style.left = `${(point.x / 1000) * 100}%`;
                
                // Adjusting the top position relative to SVG height (300px viewBox)
                helicopter.style.top = `${(point.y / 300) * 100}%`;
                helicopter.style.transform = `translate(-50%, -50%) rotate(15deg)`;
                
                // Update active trail (always forward)
                routeActive.style.strokeDasharray = `${progress * pathLength}, 2000`;
                
            } catch(e) {
                // SVG getPointAtLength might not be ready immediately
            }
        }

        requestAnimationFrame(animateHelicopter);
    }

    // Start animation when path is ready
    setTimeout(() => {
        requestAnimationFrame(animateHelicopter);
    }, 500);
}

// Search Bar Logic
document.addEventListener('DOMContentLoaded', () => {
    
    // Testimonial Carousel Logic
    const revCarousel = document.getElementById('reviewCarousel');
    const revPrevBtn = document.getElementById('revPrevBtn');
    const revNextBtn = document.getElementById('revNextBtn');
    
    if (revCarousel && revPrevBtn && revNextBtn) {
        revPrevBtn.addEventListener('click', () => {
            revCarousel.scrollBy({ left: -300, behavior: 'smooth' });
        });
        
        revNextBtn.addEventListener('click', () => {
            revCarousel.scrollBy({ left: 300, behavior: 'smooth' });
        });
        
        // Video Hover to Play logic
        const videoCards = document.querySelectorAll('.review-card.video-card');
        videoCards.forEach(card => {
            const video = card.querySelector('video');
            if (video) {
                card.addEventListener('mouseenter', () => {
                    video.play().catch(e => console.log('Auto-play prevented by browser', e));
                });
                card.addEventListener('mouseleave', () => {
                    video.pause();
                });
            }
        });
    }

    // Homepage Package Filter & Search Logic
    const filterBtns = document.querySelectorAll('.pkg-filter-btn');
    const searchInput = document.getElementById('pkgSearchInput');
    const pkgCards = document.querySelectorAll('.premium-card[data-transport]');

    if (filterBtns.length && pkgCards.length) {
        let activeFilter = 'all';

        const applyFilters = () => {
            const q = (searchInput ? searchInput.value : '').trim().toLowerCase();
            pkgCards.forEach(card => {
                const transport = card.getAttribute('data-transport') || '';
                const price = parseInt(card.getAttribute('data-price') || '0', 10);
                const title = card.getAttribute('data-title') || '';

                let matchesFilter = true;
                if (activeFilter === 'budget') {
                    matchesFilter = price > 0 && price <= 50000;
                } else if (activeFilter !== 'all') {
                    matchesFilter = transport === activeFilter;
                }

                const matchesSearch = !q || title.includes(q);
                card.style.display = (matchesFilter && matchesSearch) ? '' : 'none';
            });

            // Hide empty package sections
            document.querySelectorAll('.premium-packages-section').forEach(sec => {
                const cardsInSec = sec.querySelectorAll('.premium-card[data-transport]');
                if (!cardsInSec.length) return;
                const anyVisible = Array.from(cardsInSec).some(c => c.style.display !== 'none');
                sec.style.display = anyVisible ? '' : 'none';
            });
        };

        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                activeFilter = btn.getAttribute('data-filter') || 'all';
                filterBtns.forEach(b => {
                    const isAct = b === btn;
                    b.classList.toggle('active', isAct);
                    b.style.background = isAct ? '#ff5e00' : '#f8f9fa';
                    b.style.color = isAct ? '#fff' : '#333';
                    b.style.borderColor = isAct ? '#ff5e00' : '#ddd';
                });
                applyFilters();
            });
        });

        if (searchInput) {
            searchInput.addEventListener('input', applyFilters);
        }
    }
});

function handleInquirySubmit(event) {
    event.preventDefault();
    const form = event.target;
    const formData = new FormData(form);
    const data = Object.fromEntries(formData.entries());

    const pkgName = (data.package || '').trim();
    const lines = [
        pkgName ? `Hi, humko "${pkgName}" package book karna hai.` : 'Hi, humko ek tour package book karna hai.',
        `Name: ${(data.name || '').trim()}`,
        `Phone: ${(data.phone || '').trim()}`
    ];
    if (data.email && data.email.trim()) {
        lines.push(`Email: ${data.email.trim()}`);
    }

    const waUrl = `https://wa.me/918445214371?text=${encodeURIComponent(lines.join('\n'))}`;

    // Save inquiry in background (best-effort) without blocking WhatsApp popup
    fetch('/api/inquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
        keepalive: true
    }).catch(() => {});

    const popup = window.open(waUrl, '_blank');
    if (!popup) {
        window.location.href = waUrl;
    }

    form.reset();
    if (typeof closeModal === 'function') {
        try { closeModal(); } catch (e) {}
    }
}

