import React, { useState } from 'react';

const PricingPage = ({ onBack, onUpgrade }) => {
    const [billingCycle, setBillingCycle] = useState('monthly'); // 'monthly' or 'yearly'
    const [currency, setCurrency] = useState('INR'); // 'INR' or 'USD'

    const getPrice = (plan) => {
        if (plan.price === 'Custom') return 'Custom';

        const prices = {
            'Basic': {
                monthly: { INR: '1,200', USD: '15', perUser: currency === 'INR' ? '₹40' : '$0.50' },
                yearly: { INR: '720', USD: '9', perUser: currency === 'INR' ? '₹24' : '$0.30' }
            },
            'Pro': {
                monthly: { INR: '4,000', USD: '50', perUser: currency === 'INR' ? '₹36.36' : '$0.45' },
                yearly: { INR: '2,400', USD: '30', perUser: currency === 'INR' ? '₹21.82' : '$0.27' }
            },
            'Enterprise': {
                monthly: { INR: '6,000', USD: '75', perUser: currency === 'INR' ? '₹35.29' : '$0.44' },
                yearly: { INR: '3,600', USD: '45', perUser: currency === 'INR' ? '₹21.18' : '$0.26' }
            }
        };

        return prices[plan.name]?.[billingCycle][currency];
    };

    const getPerUser = (planName) => {
        const perUser = {
            'Basic': { monthly: currency === 'INR' ? '₹40' : '$0.50', yearly: currency === 'INR' ? '₹24' : '$0.30' },
            'Pro': { monthly: currency === 'INR' ? '₹36.36' : '$0.45', yearly: currency === 'INR' ? '₹21.82' : '$0.27' },
            'Enterprise': { monthly: currency === 'INR' ? '₹35.29' : '$0.44', yearly: currency === 'INR' ? '₹21.18' : '$0.26' }
        };
        return perUser[planName]?.[billingCycle];
    };

    const plans = [
        {
            name: 'Basic',
            users: '30 Paid Users',
            features: [
                'Up to 30 users',
                `${getPerUser('Basic')} / user / month`,
                'Email support',
                'Basic analytics'
            ],
            buttonText: 'Upgrade',
            isPopular: false
        },
        {
            name: 'Pro',
            users: '100 Paid Users',
            bonus: '+ 10 Free Users',
            features: [
                'Up to 100 Paid users',
                '+10 Free users (110 Total)',
                `${getPerUser('Pro')} / user / month`,
                'Priority support',
                'Advanced analytics'
            ],
            buttonText: 'Upgrade',
            isPopular: true
        },
        {
            name: 'Enterprise',
            users: '150 Paid Users',
            bonus: '+ 20 Free Users',
            features: [
                'Up to 150 Paid users',
                '+20 Free users (170 Total)',
                `${getPerUser('Enterprise')} / user / month`,
                '24/7 support',
                'Dedicated account manager'
            ],
            buttonText: 'Upgrade',
            isPopular: false
        },
        {
            name: 'Custom Enterprise',
            price: 'Custom',
            users: 'Unlimited possibilities',
            features: [
                'Fully customizable users',
                'Custom pricing options',
                'Dedicated support team',
                'On-premise deployment options',
                'Custom integrations'
            ],
            buttonText: 'Contact',
            isPopular: false
        }
    ];

    return (
        <div className="min-h-screen bg-[#f8fafc] font-outfit py-12 px-4 sm:px-6 lg:px-8">
            <div className="max-w-7xl mx-auto">
                {/* Header Section */}
                <div className="flex flex-col md:flex-row justify-between items-start mb-12">
                    <div>
                        <button
                            onClick={onBack}
                            className="mb-4 text-primary font-semibold hover:underline flex items-center gap-2"
                        >
                            ← Back to Landing Page
                        </button>
                        <h1 className="text-4xl font-extrabold text-dark mb-2 tracking-tight">Skandax <span className="text-primary italic">INT</span></h1>
                        <p className="text-slate-500 font-medium tracking-wide">Manage your premium Skandax subscription and unified business tools</p>
                    </div>

                    {/* Launching Offer Card */}
                    <div className="mt-8 md:mt-0 bg-[#fff5f2] rounded-2xl p-6 border border-orange-100 shadow-sm max-w-sm">
                        <div className="space-y-4">
                            <div className="flex items-center justify-between gap-4">
                                <div className="flex flex-col">
                                    <span className="text-xs text-slate-400 line-through">Actual price per user: {currency === 'INR' ? '₹100' : '$1.5'}</span>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="bg-red-100 text-red-600 text-[10px] font-bold px-2 py-0.5 rounded uppercase">Yearly</span>
                                        <span className="text-sm font-bold text-dark">Launching Offer: <span className="text-red-600">85% OFF</span></span>
                                    </div>
                                </div>
                            </div>
                            <div className="flex items-center justify-between gap-4">
                                <div className="flex flex-col">
                                    <span className="text-xs text-slate-400 line-through">Actual price per user: {currency === 'INR' ? '₹100' : '$1.5'}</span>
                                    <div className="flex items-center gap-2 mt-1">
                                        <span className="bg-orange-100 text-orange-600 text-[10px] font-bold px-2 py-0.5 rounded uppercase">Monthly</span>
                                        <span className="text-sm font-bold text-dark">Launching Offer: <span className="text-orange-600">60% OFF</span></span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Header Subtitle */}
                <div className="mb-10 text-center">
                    <h2 className="text-2xl font-bold text-dark mb-2">Subscription Plans</h2>
                    <div className="h-1.5 w-20 bg-primary mx-auto rounded-full"></div>
                </div>

                <div className="animate-fade-in">
                    {/* Toggles */}
                    <div className="flex flex-col sm:flex-row justify-center items-center gap-6 mb-16">
                        <div className="flex items-center gap-3 bg-white p-2.5 rounded-full shadow-sm border border-slate-100">
                            <button
                                onClick={() => setBillingCycle('monthly')}
                                className={`text-sm font-bold px-3 transition-colors ${billingCycle === 'monthly' ? 'text-emerald-500' : 'text-slate-400'}`}
                            >
                                Monthly (60% OFF)
                            </button>
                            <button
                                onClick={() => setBillingCycle(billingCycle === 'monthly' ? 'yearly' : 'monthly')}
                                className="w-12 h-6 bg-slate-100 rounded-full relative transition-all border border-slate-200 shadow-inner group"
                            >
                                <div className={`absolute top-0.5 w-5 h-5 rounded-full transition-all duration-300 ease-in-out ${billingCycle === 'yearly' ? 'left-[1.625rem] bg-primary shadow-md shadow-primary/40' : 'left-0.5 bg-white shadow-sm'}`}>
                                </div>
                            </button>
                            <button
                                onClick={() => setBillingCycle('yearly')}
                                className={`text-sm font-bold px-3 transition-colors ${billingCycle === 'yearly' ? 'text-emerald-500' : 'text-slate-400'}`}
                            >
                                Yearly (85% OFF)
                            </button>
                        </div>

                        <div className="w-px h-8 bg-slate-200 hidden sm:block"></div>

                        <div className="flex items-center gap-3 bg-white p-2.5 rounded-full shadow-sm border border-slate-100">
                            <button
                                onClick={() => setCurrency('INR')}
                                className={`text-sm font-bold px-3 transition-colors ${currency === 'INR' ? 'text-dark' : 'text-slate-400'}`}
                            >
                                INR (₹)
                            </button>
                            <button
                                onClick={() => setCurrency(currency === 'INR' ? 'USD' : 'INR')}
                                className="w-12 h-6 bg-slate-100 rounded-full relative transition-all border border-slate-200 shadow-inner group"
                            >
                                <div className={`absolute top-0.5 w-5 h-5 rounded-full transition-all duration-300 ease-in-out ${currency === 'USD' ? 'left-[1.625rem] bg-primary shadow-md shadow-primary/40' : 'left-0.5 bg-white shadow-sm'}`}>
                                </div>
                            </button>
                            <button
                                onClick={() => setCurrency('USD')}
                                className={`text-sm font-bold px-3 transition-colors ${currency === 'USD' ? 'text-dark' : 'text-slate-400'}`}
                            >
                                USD ($)
                            </button>
                        </div>
                    </div>

                    {/* Pricing Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {plans.map((plan, index) => (
                            <div
                                key={index}
                                className={`relative bg-white rounded-[2rem] p-8 border hover:shadow-2xl transition-all duration-500 flex flex-col ${plan.isPopular
                                    ? 'border-primary ring-1 ring-primary shadow-xl scale-105 z-10'
                                    : 'border-slate-100 hover:border-slate-200'
                                    }`}
                            >
                                {plan.isPopular && (
                                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 bg-primary text-white text-[10px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest shadow-lg">
                                        Most Popular
                                    </div>
                                )}

                                <div className="text-center mb-8">
                                    <h3 className="text-xl font-bold text-dark mb-4">{plan.name}</h3>
                                    <div className="flex justify-center items-baseline gap-1">
                                        <span className="text-3xl font-black text-dark">
                                            {getPrice(plan) !== 'Custom' && currency === 'INR' ? '₹' : ''}
                                            {getPrice(plan) !== 'Custom' && currency === 'USD' ? '$' : ''}
                                            {getPrice(plan)}
                                        </span>
                                        {getPrice(plan) !== 'Custom' && <span className="text-slate-400 font-medium">/mo</span>}
                                    </div>
                                    <p className="text-xs text-slate-400 mt-2 font-medium">{plan.users}</p>
                                    {plan.bonus && <p className="text-xs text-emerald-500 font-bold mt-1">{plan.bonus}</p>}
                                </div>

                                <ul className="space-y-4 mb-10 flex-1">
                                    {plan.features.map((feature, fIndex) => (
                                        <li key={fIndex} className="flex items-start gap-3">
                                            <span className="text-emerald-500 text-sm">✓</span>
                                            <span className="text-sm text-slate-600 font-medium">{feature}</span>
                                        </li>
                                    ))}
                                </ul>

                                <button
                                    onClick={onUpgrade}
                                    className={`w-full py-4 rounded-xl font-bold transition-all ${plan.isPopular
                                        ? 'bg-primary hover:bg-primary-dark text-white shadow-lg shadow-primary/30'
                                        : 'bg-white border-2 border-slate-200 text-slate-700 hover:border-primary hover:text-primary'
                                        }`}>
                                    {plan.buttonText}
                                </button>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PricingPage;
