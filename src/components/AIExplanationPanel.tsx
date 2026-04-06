import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BrainCircuit, Sparkles } from 'lucide-react';

interface Props {
    classicalExplanation?: string;
    quantumExplanation?: string;
    isLoading?: boolean;
}

const AIExplanationPanel: React.FC<Props> = ({ classicalExplanation, quantumExplanation, isLoading }) => {
    return (
        <div className="glass-card p-6 border-l-4 border-l-primary relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10">
                <BrainCircuit size={100} />
            </div>

            <div className="flex items-center gap-3 mb-6 relative z-10">
                <div className="p-2 bg-primary/20 rounded-lg text-primary">
                    <Sparkles size={24} />
                </div>
                <h3 className="text-xl font-semibold">AI Portfolio Explanation</h3>
            </div>

            <div className="space-y-6 relative z-10">
                <AnimatePresence>
                    {isLoading ? (
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            className="flex items-center gap-3 text-gray-400"
                        >
                            <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                            Generating insights...
                        </motion.div>
                    ) : (
                        <>
                            {classicalExplanation && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 }}
                                    className="bg-darkbg/50 p-4 rounded-xl border border-gray-700/50"
                                >
                                    <h4 className="text-secondary font-semibold mb-2 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-secondary"></span>
                                        Classical Logic
                                    </h4>
                                    <p className="text-gray-300 leading-relaxed text-sm">
                                        {classicalExplanation}
                                    </p>
                                </motion.div>
                            )}

                            {quantumExplanation && (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.2 }}
                                    className="bg-primary/5 p-4 rounded-xl border border-primary/20"
                                >
                                    <h4 className="text-purple-400 font-semibold mb-2 flex items-center gap-2">
                                        <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                                        Quantum QAOA Logic
                                    </h4>
                                    <p className="text-gray-300 leading-relaxed text-sm">
                                        {quantumExplanation}
                                    </p>
                                </motion.div>
                            )}

                            {!classicalExplanation && !quantumExplanation && (
                                <div className="text-gray-500 italic text-sm">
                                    Run the optimization algorithms to generate an AI explanation of the selected portfolios.
                                </div>
                            )}
                        </>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default AIExplanationPanel;
